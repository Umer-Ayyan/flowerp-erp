from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, date as date_type
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.manufacturing.models.manufacturing import WorkOrder, WorkOrderMaterial, WorkOrderStatus


def _parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        # date-only string (Python ≤ 3.10 doesn't accept "YYYY-MM-DD" in datetime.fromisoformat)
        return datetime.combine(date_type.fromisoformat(value), datetime.min.time())


from app.modules.inventory.models.stock import MovementType
from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.services.stock_service import StockService

router = APIRouter()


def _wo_dict(w: WorkOrder) -> dict:
    materials = w.material_lines or []
    mat_cost = sum(float(m.consumed_qty or m.required_qty) * float(m.unit_cost or 0) for m in materials)
    total_cost = mat_cost + float(w.machine_cost or 0) + float(w.labour_cost or 0) + float(w.overhead_cost or 0)
    produced = float(w.produced_qty or 0)
    return {
        "id": str(w.id),
        "wo_no": w.wo_no,
        "bom_id": str(w.bom_id) if w.bom_id else None,
        "machine_id": str(w.machine_id) if w.machine_id else None,
        "product_id": str(w.product_id),
        "product_name": w.product_name,
        "planned_qty": w.planned_qty,
        "produced_qty": w.produced_qty,
        "rejected_qty": w.rejected_qty,
        "unit": w.unit,
        "status": w.status,
        "planned_start": w.planned_start.isoformat() if w.planned_start else None,
        "planned_end": w.planned_end.isoformat() if w.planned_end else None,
        "actual_start": w.actual_start.isoformat() if w.actual_start else None,
        "actual_end": w.actual_end.isoformat() if w.actual_end else None,
        "notes": w.notes,
        # Cost breakdown
        "material_cost": round(mat_cost, 2),
        "machine_cost": round(float(w.machine_cost or 0), 2),
        "labour_cost": round(float(w.labour_cost or 0), 2),
        "overhead_cost": round(float(w.overhead_cost or 0), 2),
        "total_cost": round(total_cost, 2),
        "cost_per_unit": round(total_cost / produced, 2) if produced > 0 else 0,
        "materials": [
            {
                "id": str(m.id),
                "product_id": str(m.product_id),
                "product_name": m.product_name,
                "required_qty": m.required_qty,
                "consumed_qty": m.consumed_qty,
                "unit": m.unit,
                "unit_cost": m.unit_cost,
                "line_cost": round(float(m.consumed_qty or m.required_qty) * float(m.unit_cost or 0), 2),
            }
            for m in materials
        ],
        "created_at": w.created_at.isoformat() if w.created_at else None,
    }


@router.get("")
async def list_work_orders(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(WorkOrder).where(
        WorkOrder.organization_id == current_user.organization_id,
        WorkOrder.is_deleted == False,
    )
    if status:
        q = q.where(WorkOrder.status == status)
    q = q.order_by(WorkOrder.created_at.desc())
    result = await db.execute(q)
    wos = result.scalars().all()
    for w in wos:
        await db.refresh(w, ["material_lines"])
    return [_wo_dict(w) for w in wos]


@router.post("", status_code=201)
async def create_work_order(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count = await db.execute(select(func.count()).where(WorkOrder.organization_id == current_user.organization_id))
    n = (count.scalar() or 0) + 1
    wo_no = payload.get("wo_no") or f"WO-{n:04d}"

    materials_data = payload.pop("materials", [])
    bom_obj = None

    # If BOM provided, load it to auto-fill product and materials
    if payload.get("bom_id"):
        from app.modules.manufacturing.models.manufacturing import BillOfMaterials

        try:
            bom_uuid = uuid.UUID(str(payload["bom_id"]))
        except (ValueError, AttributeError):
            raise HTTPException(
                status_code=422, detail={"error": "VALIDATION_ERROR", "message": "bom_id must be a valid UUID"}
            )
        bom_result = await db.execute(select(BillOfMaterials).where(BillOfMaterials.id == bom_uuid))
        bom_obj = bom_result.scalar_one_or_none()
        if bom_obj and not materials_data:
            await db.refresh(bom_obj, ["items"])
            qty_factor = float(payload.get("planned_qty", 1)) / float(bom_obj.quantity or 1)
            materials_data = [
                {
                    "product_id": str(i.product_id),
                    "product_name": i.product_name or "",
                    "required_qty": float(i.quantity) * qty_factor,
                    "unit": i.unit,
                    "unit_cost": i.unit_cost,
                }
                for i in bom_obj.items
            ]

    # Auto-fill product_id/product_name from BOM when not provided directly
    product_id_str = payload.get("product_id") or (str(bom_obj.product_id) if bom_obj else None)
    product_name_str = payload.get("product_name") or payload.get("name") or (bom_obj.product_name if bom_obj else None)
    if not product_id_str:
        raise HTTPException(
            status_code=422,
            detail={"error": "VALIDATION_ERROR", "message": "product_id is required (or provide bom_id to auto-fill)"},
        )
    try:
        product_uuid = uuid.UUID(str(product_id_str))
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=422, detail={"error": "VALIDATION_ERROR", "message": "product_id must be a valid UUID"}
        )

    # Accept planned_date as alias for planned_start
    planned_start_raw = payload.get("planned_start") or payload.get("planned_date")

    wo = WorkOrder(
        organization_id=current_user.organization_id,
        wo_no=wo_no,
        bom_id=uuid.UUID(str(payload["bom_id"])) if payload.get("bom_id") else None,
        product_id=product_uuid,
        product_name=product_name_str or "",
        planned_qty=float(payload.get("planned_qty", 1)),
        unit=payload.get("unit", "pcs"),
        status=WorkOrderStatus.DRAFT,
        notes=payload.get("notes"),
        planned_start=_parse_datetime(planned_start_raw),
        planned_end=_parse_datetime(payload.get("planned_end")),
    )
    db.add(wo)
    await db.flush()

    for m in materials_data:
        db.add(
            WorkOrderMaterial(
                organization_id=current_user.organization_id,
                work_order_id=wo.id,
                product_id=uuid.UUID(m["product_id"]),
                product_name=m["product_name"],
                required_qty=float(m["required_qty"]),
                unit=m.get("unit", "pcs"),
                unit_cost=float(m.get("unit_cost", 0)),
            )
        )

    await db.commit()
    await db.refresh(wo, ["material_lines"])
    return _wo_dict(wo)


@router.get("/{wo_id}")
async def get_work_order(
    wo_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkOrder).where(
            WorkOrder.id == uuid.UUID(wo_id),
            WorkOrder.organization_id == current_user.organization_id,
        )
    )
    wo = result.scalar_one_or_none()
    if not wo:
        raise HTTPException(404, "Work order not found")
    await db.refresh(wo, ["material_lines", "qc_checks"])
    return _wo_dict(wo)


@router.put("/{wo_id}")
async def update_work_order(
    wo_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkOrder).where(
            WorkOrder.id == uuid.UUID(wo_id),
            WorkOrder.organization_id == current_user.organization_id,
        )
    )
    wo = result.scalar_one_or_none()
    if not wo:
        raise HTTPException(404, "Work order not found")

    for field in [
        "status",
        "produced_qty",
        "rejected_qty",
        "notes",
        "actual_start",
        "actual_end",
        "machine_id",
        "machine_cost",
        "labour_cost",
        "overhead_cost",
    ]:
        if field in payload:
            val = payload[field]
            if field in ["actual_start", "actual_end"] and val:
                val = _parse_datetime(val)
            setattr(wo, field, val)

    # Auto-set actual_start when confirmed
    if payload.get("status") == WorkOrderStatus.IN_PROGRESS and not wo.actual_start:
        wo.actual_start = datetime.now(timezone.utc)

    completing = payload.get("status") == WorkOrderStatus.COMPLETED and wo.status != WorkOrderStatus.COMPLETED
    if completing and not wo.actual_end:
        wo.actual_end = datetime.now(timezone.utc)

    await db.flush()

    # ── Inventory integration on completion ──────────────────────────────
    if completing:
        await db.refresh(wo, ["material_lines"])
        # Save total material cost
        mat_cost = sum(float(m.consumed_qty or m.required_qty) * float(m.unit_cost or 0) for m in wo.material_lines)
        wo.total_material_cost = mat_cost

        # Get default warehouse (first one for the org)
        wh_result = await db.execute(
            select(Warehouse)
            .where(
                Warehouse.organization_id == current_user.organization_id,
                Warehouse.is_deleted == False,
            )
            .limit(1)
        )
        warehouse = wh_result.scalar_one_or_none()

        if warehouse:
            svc = StockService(db, current_user.organization_id)

            # 1. Deduct raw materials
            for mat in wo.material_lines or []:
                consumed = float(mat.consumed_qty or mat.required_qty)
                if consumed > 0:
                    try:
                        await svc.deduct_stock(
                            product_id=mat.product_id,
                            warehouse_id=warehouse.id,
                            quantity=consumed,
                            movement_type=MovementType.OUT,
                            reference_type="work_order",
                            reference_id=wo.id,
                            reference_number=wo.wo_no,
                            notes=f"Consumed in {wo.wo_no}",
                            created_by=current_user.id,
                        )
                    except Exception:
                        # Don't block completion if stock goes negative — just record
                        await svc.add_stock(
                            product_id=mat.product_id,
                            warehouse_id=warehouse.id,
                            quantity=0,  # ensure stock record exists
                            movement_type=MovementType.OUT,
                            reference_type="work_order",
                            reference_id=wo.id,
                            reference_number=wo.wo_no,
                            notes=f"Consumed in {wo.wo_no} (negative stock allowed)",
                            created_by=current_user.id,
                        )

            # 2. Add finished goods to stock
            produced = float(payload.get("produced_qty") or wo.produced_qty or wo.planned_qty)
            if produced > 0:
                await svc.add_stock(
                    product_id=wo.product_id,
                    warehouse_id=warehouse.id,
                    quantity=produced,
                    movement_type=MovementType.PRODUCTION,
                    reference_type="work_order",
                    reference_id=wo.id,
                    reference_number=wo.wo_no,
                    notes=f"Produced in {wo.wo_no}",
                    created_by=current_user.id,
                )

    await db.commit()
    await db.refresh(wo, ["material_lines"])
    return _wo_dict(wo)


@router.delete("/{wo_id}")
async def delete_work_order(
    wo_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WorkOrder).where(
            WorkOrder.id == uuid.UUID(wo_id),
            WorkOrder.organization_id == current_user.organization_id,
        )
    )
    wo = result.scalar_one_or_none()
    if not wo:
        raise HTTPException(404, "Work order not found")
    wo.is_deleted = True
    await db.commit()
    return {"deleted": True}
