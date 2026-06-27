from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, extract
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.textile.models.textile import (
    YarnLot,
    TextileMachine,
    FabricOrder,
    DyeingRecord,
    FinishingRecord,
    FabricStock,
)

router = APIRouter()


# ── helpers ──────────────────────────────────────────────────────────────────


def _yarn_dict(y: YarnLot) -> dict:
    return {
        "id": str(y.id),
        "lot_number": y.lot_number,
        "yarn_type": y.yarn_type,
        "count": y.count,
        "supplier_id": str(y.supplier_id) if y.supplier_id else None,
        "quantity_kg": y.quantity_kg,
        "remaining_kg": y.remaining_kg,
        "rate_per_kg": y.rate_per_kg,
        "color": y.color,
        "received_date": y.received_date.isoformat() if y.received_date else None,
        "status": y.status,
        "created_at": y.created_at.isoformat() if y.created_at else None,
    }


def _machine_dict(m: TextileMachine) -> dict:
    return {
        "id": str(m.id),
        "name": m.name,
        "machine_type": m.machine_type,
        "capacity": m.capacity,
        "status": m.status,
        "last_maintenance": m.last_maintenance.isoformat() if m.last_maintenance else None,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


def _order_dict(o: FabricOrder) -> dict:
    return {
        "id": str(o.id),
        "order_number": o.order_number,
        "fabric_type": o.fabric_type,
        "design_reference": o.design_reference,
        "width_inches": o.width_inches,
        "target_meters": o.target_meters,
        "produced_meters": o.produced_meters,
        "yarn_lot_id": str(o.yarn_lot_id) if o.yarn_lot_id else None,
        "yarn_consumed_kg": o.yarn_consumed_kg,
        "machine_id": str(o.machine_id) if o.machine_id else None,
        "start_date": o.start_date.isoformat() if o.start_date else None,
        "end_date": o.end_date.isoformat() if o.end_date else None,
        "status": o.status,
        "notes": o.notes,
        "created_at": o.created_at.isoformat() if o.created_at else None,
    }


def _dyeing_dict(d: DyeingRecord) -> dict:
    return {
        "id": str(d.id),
        "fabric_order_id": str(d.fabric_order_id),
        "batch_number": d.batch_number,
        "color_name": d.color_name,
        "color_code": d.color_code,
        "dye_recipe": d.dye_recipe,
        "fabric_meters": d.fabric_meters,
        "machine_id": str(d.machine_id) if d.machine_id else None,
        "process_date": d.process_date.isoformat() if d.process_date else None,
        "status": d.status,
        "quality_grade": d.quality_grade,
        "rejection_meters": d.rejection_meters,
        "notes": d.notes,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


def _finishing_dict(f: FinishingRecord) -> dict:
    return {
        "id": str(f.id),
        "fabric_order_id": str(f.fabric_order_id),
        "process_type": f.process_type,
        "input_meters": f.input_meters,
        "output_meters": f.output_meters,
        "shrinkage_percent": f.shrinkage_percent,
        "process_date": f.process_date.isoformat() if f.process_date else None,
        "status": f.status,
        "notes": f.notes,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


def _stock_dict(s: FabricStock) -> dict:
    return {
        "id": str(s.id),
        "fabric_order_id": str(s.fabric_order_id) if s.fabric_order_id else None,
        "fabric_type": s.fabric_type,
        "color": s.color,
        "width_inches": s.width_inches,
        "available_meters": s.available_meters,
        "reserved_meters": s.reserved_meters,
        "rate_per_meter": s.rate_per_meter,
        "location": s.location,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


async def _next_order_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    year = datetime.now().year
    result = await db.execute(
        select(func.count(FabricOrder.id)).where(
            FabricOrder.organization_id == org_id,
            FabricOrder.is_deleted == False,
        )
    )
    count = result.scalar() or 0
    return f"FAB-{year}-{count + 1:04d}"


async def _next_batch_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(
        select(func.count(DyeingRecord.id)).where(
            DyeingRecord.organization_id == org_id,
            DyeingRecord.is_deleted == False,
        )
    )
    count = result.scalar() or 0
    return f"DYE-{count + 1:04d}"


# ── Yarn Lots ─────────────────────────────────────────────────────────────────


@router.get("/yarn-lots")
async def list_yarn_lots(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(YarnLot).where(
        YarnLot.organization_id == current_user.organization_id,
        YarnLot.is_deleted == False,
    )
    if status:
        q = q.where(YarnLot.status == status)
    q = q.order_by(YarnLot.created_at.desc())
    result = await db.execute(q)
    return [_yarn_dict(y) for y in result.scalars().all()]


@router.post("/yarn-lots")
async def create_yarn_lot(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    qty = float(body.get("quantity_kg", 0))
    lot = YarnLot(
        organization_id=current_user.organization_id,
        lot_number=body["lot_number"],
        yarn_type=body["yarn_type"],
        count=body["count"],
        supplier_id=uuid.UUID(body["supplier_id"]) if body.get("supplier_id") else None,
        quantity_kg=qty,
        remaining_kg=float(body.get("remaining_kg", qty)),
        rate_per_kg=float(body.get("rate_per_kg", 0)),
        color=body.get("color"),
        received_date=date.fromisoformat(body["received_date"]) if body.get("received_date") else date.today(),
        status=body.get("status", "available"),
    )
    db.add(lot)
    await db.flush()
    return _yarn_dict(lot)


@router.get("/yarn-lots/{lot_id}")
async def get_yarn_lot(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(YarnLot).where(YarnLot.id == uuid.UUID(lot_id), YarnLot.organization_id == current_user.organization_id)
    )
    lot = result.scalar_one_or_none()
    if not lot:
        raise HTTPException(404, "Yarn lot not found")
    return _yarn_dict(lot)


@router.put("/yarn-lots/{lot_id}")
async def update_yarn_lot(
    lot_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(YarnLot).where(YarnLot.id == uuid.UUID(lot_id), YarnLot.organization_id == current_user.organization_id)
    )
    lot = result.scalar_one_or_none()
    if not lot:
        raise HTTPException(404, "Yarn lot not found")
    for field in ["lot_number", "yarn_type", "count", "color", "status"]:
        if field in body:
            setattr(lot, field, body[field])
    for field in ["quantity_kg", "remaining_kg", "rate_per_kg"]:
        if field in body:
            setattr(lot, field, float(body[field]))
    if "received_date" in body and body["received_date"]:
        lot.received_date = date.fromisoformat(body["received_date"])
    await db.flush()
    return _yarn_dict(lot)


@router.delete("/yarn-lots/{lot_id}")
async def delete_yarn_lot(
    lot_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(YarnLot).where(YarnLot.id == uuid.UUID(lot_id), YarnLot.organization_id == current_user.organization_id)
    )
    lot = result.scalar_one_or_none()
    if not lot:
        raise HTTPException(404, "Yarn lot not found")
    lot.is_deleted = True
    lot.deleted_at = datetime.now(timezone.utc)
    await db.flush()
    return {"success": True}


# ── Fabric Orders ─────────────────────────────────────────────────────────────


@router.get("/fabric-orders")
async def list_fabric_orders(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(FabricOrder).where(
        FabricOrder.organization_id == current_user.organization_id,
        FabricOrder.is_deleted == False,
    )
    if status:
        q = q.where(FabricOrder.status == status)
    q = q.order_by(FabricOrder.created_at.desc())
    result = await db.execute(q)
    return [_order_dict(o) for o in result.scalars().all()]


@router.post("/fabric-orders")
async def create_fabric_order(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order_number = await _next_order_number(db, current_user.organization_id)
    order = FabricOrder(
        organization_id=current_user.organization_id,
        order_number=order_number,
        fabric_type=body["fabric_type"],
        design_reference=body.get("design_reference"),
        width_inches=float(body.get("width_inches", 0)),
        target_meters=float(body.get("target_meters", 0)),
        produced_meters=0,
        yarn_lot_id=uuid.UUID(body["yarn_lot_id"]) if body.get("yarn_lot_id") else None,
        yarn_consumed_kg=0,
        machine_id=uuid.UUID(body["machine_id"]) if body.get("machine_id") else None,
        start_date=date.fromisoformat(body["start_date"]) if body.get("start_date") else None,
        end_date=date.fromisoformat(body["end_date"]) if body.get("end_date") else None,
        status=body.get("status", "planned"),
        notes=body.get("notes"),
    )
    db.add(order)
    await db.flush()
    return _order_dict(order)


@router.get("/fabric-orders/{order_id}")
async def get_fabric_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FabricOrder).where(
            FabricOrder.id == uuid.UUID(order_id), FabricOrder.organization_id == current_user.organization_id
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(404, "Fabric order not found")
    return _order_dict(order)


@router.put("/fabric-orders/{order_id}")
async def update_fabric_order(
    order_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FabricOrder).where(
            FabricOrder.id == uuid.UUID(order_id), FabricOrder.organization_id == current_user.organization_id
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(404, "Fabric order not found")
    for field in ["fabric_type", "design_reference", "status", "notes"]:
        if field in body:
            setattr(order, field, body[field])
    for field in ["width_inches", "target_meters", "produced_meters", "yarn_consumed_kg"]:
        if field in body:
            setattr(order, field, float(body[field]))
    if "yarn_lot_id" in body:
        order.yarn_lot_id = uuid.UUID(body["yarn_lot_id"]) if body["yarn_lot_id"] else None
    if "machine_id" in body:
        order.machine_id = uuid.UUID(body["machine_id"]) if body["machine_id"] else None
    if "start_date" in body and body["start_date"]:
        order.start_date = date.fromisoformat(body["start_date"])
    if "end_date" in body and body["end_date"]:
        order.end_date = date.fromisoformat(body["end_date"])
    await db.flush()
    return _order_dict(order)


@router.post("/fabric-orders/{order_id}/update-progress")
async def update_order_progress(
    order_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FabricOrder).where(
            FabricOrder.id == uuid.UUID(order_id), FabricOrder.organization_id == current_user.organization_id
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(404, "Fabric order not found")
    if "produced_meters" in body:
        order.produced_meters = float(body["produced_meters"])
    if "yarn_consumed_kg" in body:
        order.yarn_consumed_kg = float(body["yarn_consumed_kg"])
    if "status" in body:
        order.status = body["status"]
    await db.flush()
    return _order_dict(order)


# ── Dyeing ────────────────────────────────────────────────────────────────────


@router.get("/dyeing")
async def list_dyeing(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(DyeingRecord).where(
        DyeingRecord.organization_id == current_user.organization_id,
        DyeingRecord.is_deleted == False,
    )
    if status:
        q = q.where(DyeingRecord.status == status)
    q = q.order_by(DyeingRecord.created_at.desc())
    result = await db.execute(q)
    return [_dyeing_dict(d) for d in result.scalars().all()]


@router.post("/dyeing")
async def create_dyeing(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    batch_number = body.get("batch_number") or await _next_batch_number(db, current_user.organization_id)
    record = DyeingRecord(
        organization_id=current_user.organization_id,
        fabric_order_id=uuid.UUID(body["fabric_order_id"]),
        batch_number=batch_number,
        color_name=body["color_name"],
        color_code=body.get("color_code"),
        dye_recipe=body.get("dye_recipe"),
        fabric_meters=float(body.get("fabric_meters", 0)),
        machine_id=uuid.UUID(body["machine_id"]) if body.get("machine_id") else None,
        process_date=date.fromisoformat(body["process_date"]) if body.get("process_date") else date.today(),
        status=body.get("status", "pending"),
        quality_grade=body.get("quality_grade"),
        rejection_meters=float(body.get("rejection_meters", 0)),
        notes=body.get("notes"),
    )
    db.add(record)
    await db.flush()
    return _dyeing_dict(record)


@router.put("/dyeing/{record_id}")
async def update_dyeing(
    record_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(DyeingRecord).where(
            DyeingRecord.id == uuid.UUID(record_id), DyeingRecord.organization_id == current_user.organization_id
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(404, "Dyeing record not found")
    for field in ["color_name", "color_code", "dye_recipe", "status", "quality_grade", "notes"]:
        if field in body:
            setattr(record, field, body[field])
    for field in ["fabric_meters", "rejection_meters"]:
        if field in body:
            setattr(record, field, float(body[field]))
    if "process_date" in body and body["process_date"]:
        record.process_date = date.fromisoformat(body["process_date"])
    if "machine_id" in body:
        record.machine_id = uuid.UUID(body["machine_id"]) if body["machine_id"] else None
    await db.flush()
    return _dyeing_dict(record)


# ── Finishing ─────────────────────────────────────────────────────────────────


@router.get("/finishing")
async def list_finishing(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(FinishingRecord)
        .where(
            FinishingRecord.organization_id == current_user.organization_id,
            FinishingRecord.is_deleted == False,
        )
        .order_by(FinishingRecord.created_at.desc())
    )
    result = await db.execute(q)
    return [_finishing_dict(f) for f in result.scalars().all()]


@router.post("/finishing")
async def create_finishing(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    record = FinishingRecord(
        organization_id=current_user.organization_id,
        fabric_order_id=uuid.UUID(body["fabric_order_id"]),
        process_type=body["process_type"],
        input_meters=float(body.get("input_meters", 0)),
        output_meters=float(body.get("output_meters", 0)),
        shrinkage_percent=float(body.get("shrinkage_percent", 0)),
        process_date=date.fromisoformat(body["process_date"]) if body.get("process_date") else date.today(),
        status=body.get("status", "pending"),
        notes=body.get("notes"),
    )
    db.add(record)
    await db.flush()
    return _finishing_dict(record)


# ── Machines ──────────────────────────────────────────────────────────────────


@router.get("/machines")
async def list_machines(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(TextileMachine)
        .where(
            TextileMachine.organization_id == current_user.organization_id,
            TextileMachine.is_deleted == False,
        )
        .order_by(TextileMachine.name)
    )
    result = await db.execute(q)
    return [_machine_dict(m) for m in result.scalars().all()]


@router.post("/machines")
async def create_machine(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    machine = TextileMachine(
        organization_id=current_user.organization_id,
        name=body["name"],
        machine_type=body["machine_type"],
        capacity=body.get("capacity"),
        status=body.get("status", "idle"),
        last_maintenance=date.fromisoformat(body["last_maintenance"]) if body.get("last_maintenance") else None,
    )
    db.add(machine)
    await db.flush()
    return _machine_dict(machine)


@router.put("/machines/{machine_id}/status")
async def update_machine_status(
    machine_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TextileMachine).where(
            TextileMachine.id == uuid.UUID(machine_id), TextileMachine.organization_id == current_user.organization_id
        )
    )
    machine = result.scalar_one_or_none()
    if not machine:
        raise HTTPException(404, "Machine not found")
    if "status" in body:
        machine.status = body["status"]
    if "last_maintenance" in body and body["last_maintenance"]:
        machine.last_maintenance = date.fromisoformat(body["last_maintenance"])
    if body.get("status") == "maintenance":
        machine.last_maintenance = date.today()
    await db.flush()
    return _machine_dict(machine)


# ── Fabric Stock ──────────────────────────────────────────────────────────────


@router.get("/fabric-stock")
async def list_fabric_stock(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(FabricStock)
        .where(
            FabricStock.organization_id == current_user.organization_id,
            FabricStock.is_deleted == False,
        )
        .order_by(FabricStock.created_at.desc())
    )
    result = await db.execute(q)
    return [_stock_dict(s) for s in result.scalars().all()]


@router.post("/fabric-stock")
async def create_fabric_stock(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stock = FabricStock(
        organization_id=current_user.organization_id,
        fabric_order_id=uuid.UUID(body["fabric_order_id"]) if body.get("fabric_order_id") else None,
        fabric_type=body["fabric_type"],
        color=body.get("color"),
        width_inches=float(body.get("width_inches", 0)),
        available_meters=float(body.get("available_meters", 0)),
        reserved_meters=float(body.get("reserved_meters", 0)),
        rate_per_meter=float(body.get("rate_per_meter", 0)),
        location=body.get("location"),
    )
    db.add(stock)
    await db.flush()
    return _stock_dict(stock)


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def textile_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org = current_user.organization_id
    now = datetime.now(timezone.utc)

    # Active orders (in_progress)
    active_orders_res = await db.execute(
        select(func.count(FabricOrder.id)).where(
            FabricOrder.organization_id == org,
            FabricOrder.is_deleted == False,
            FabricOrder.status == "in_progress",
        )
    )
    active_orders = active_orders_res.scalar() or 0

    # Fabric produced this month
    fabric_this_month_res = await db.execute(
        select(func.coalesce(func.sum(FabricOrder.produced_meters), 0)).where(
            FabricOrder.organization_id == org,
            FabricOrder.is_deleted == False,
            extract("month", FabricOrder.created_at) == now.month,
            extract("year", FabricOrder.created_at) == now.year,
        )
    )
    fabric_this_month = float(fabric_this_month_res.scalar() or 0)

    # Total yarn stock (remaining_kg across available lots)
    yarn_stock_res = await db.execute(
        select(func.coalesce(func.sum(YarnLot.remaining_kg), 0)).where(
            YarnLot.organization_id == org,
            YarnLot.is_deleted == False,
            YarnLot.status.in_(["available", "in_use"]),
        )
    )
    yarn_stock = float(yarn_stock_res.scalar() or 0)

    # Machines running
    machines_running_res = await db.execute(
        select(func.count(TextileMachine.id)).where(
            TextileMachine.organization_id == org,
            TextileMachine.is_deleted == False,
            TextileMachine.status == "running",
        )
    )
    machines_running = machines_running_res.scalar() or 0

    # Recent orders
    recent_orders_res = await db.execute(
        select(FabricOrder)
        .where(
            FabricOrder.organization_id == org,
            FabricOrder.is_deleted == False,
        )
        .order_by(FabricOrder.created_at.desc())
        .limit(8)
    )
    recent_orders = [_order_dict(o) for o in recent_orders_res.scalars().all()]

    # Status breakdown for chart
    status_counts: dict[str, int] = {}
    for st in ["planned", "in_progress", "completed", "cancelled"]:
        res = await db.execute(
            select(func.count(FabricOrder.id)).where(
                FabricOrder.organization_id == org,
                FabricOrder.is_deleted == False,
                FabricOrder.status == st,
            )
        )
        status_counts[st] = int(res.scalar() or 0)

    return {
        "active_orders": active_orders,
        "fabric_produced_this_month": fabric_this_month,
        "yarn_stock_kg": yarn_stock,
        "machines_running": machines_running,
        "recent_orders": recent_orders,
        "status_breakdown": status_counts,
    }


# ── Reports ───────────────────────────────────────────────────────────────────


@router.get("/reports/production")
async def production_report(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org = current_user.organization_id
    now = datetime.now(timezone.utc)

    months = []
    for m in range(1, now.month + 1):
        res = await db.execute(
            select(func.coalesce(func.sum(FabricOrder.produced_meters), 0)).where(
                FabricOrder.organization_id == org,
                FabricOrder.is_deleted == False,
                extract("month", FabricOrder.created_at) == m,
                extract("year", FabricOrder.created_at) == now.year,
            )
        )
        months.append({"month": m, "produced_meters": float(res.scalar() or 0)})

    return {"year": now.year, "monthly": months}
