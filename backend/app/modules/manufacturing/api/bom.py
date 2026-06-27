from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.manufacturing.models.manufacturing import BillOfMaterials, BOMItem, BOMStatus

router = APIRouter()


def _bom_dict(b: BillOfMaterials) -> dict:
    return {
        "id": str(b.id),
        "bom_no": b.bom_no,
        "product_id": str(b.product_id),
        "product_name": b.product_name,
        "quantity": b.quantity,
        "unit": b.unit,
        "status": b.status,
        "version": b.version,
        "notes": b.notes,
        "items": [
            {
                "id": str(i.id),
                "product_id": str(i.product_id),
                "product_name": i.product_name,
                "quantity": i.quantity,
                "unit": i.unit,
                "unit_cost": i.unit_cost,
                "notes": i.notes,
            }
            for i in (b.items or [])
        ],
        "created_at": b.created_at.isoformat() if b.created_at else None,
    }


@router.get("")
async def list_boms(
    status: str | None = None,
    search: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(BillOfMaterials).where(
        BillOfMaterials.organization_id == current_user.organization_id,
        BillOfMaterials.is_deleted == False,
    )
    if status:
        q = q.where(BillOfMaterials.status == status)
    if search:
        q = q.where(BillOfMaterials.product_name.ilike(f"%{search}%"))
    q = q.order_by(BillOfMaterials.created_at.desc())
    result = await db.execute(q)
    boms = result.scalars().all()
    for b in boms:
        await db.refresh(b, ["items"])
    return [_bom_dict(b) for b in boms]


@router.post("", status_code=201)
async def create_bom(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Auto-generate BOM number
    count = await db.execute(
        select(func.count()).where(BillOfMaterials.organization_id == current_user.organization_id)
    )
    n = (count.scalar() or 0) + 1
    bom_no = payload.get("bom_no") or f"BOM-{n:04d}"

    if not payload.get("product_id"):
        raise HTTPException(status_code=422, detail={"error": "VALIDATION_ERROR", "message": "product_id is required"})
    try:
        product_uuid = uuid.UUID(str(payload["product_id"]))
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=422, detail={"error": "VALIDATION_ERROR", "message": "product_id must be a valid UUID"}
        )

    product_name = payload.get("product_name") or payload.get("name", "")
    items_data = payload.pop("items", [])
    bom = BillOfMaterials(
        organization_id=current_user.organization_id,
        bom_no=bom_no,
        product_id=product_uuid,
        product_name=product_name,
        quantity=float(payload.get("quantity", 1)),
        unit=payload.get("unit", "pcs"),
        status=payload.get("status", BOMStatus.DRAFT),
        version=payload.get("version", "1.0"),
        notes=payload.get("notes"),
    )
    db.add(bom)
    await db.flush()

    for item in items_data:
        if not item.get("product_id"):
            raise HTTPException(
                status_code=422, detail={"error": "VALIDATION_ERROR", "message": "each BOM item requires product_id"}
            )
        try:
            item_product_uuid = uuid.UUID(str(item["product_id"]))
        except (ValueError, AttributeError):
            raise HTTPException(
                status_code=422,
                detail={"error": "VALIDATION_ERROR", "message": "BOM item product_id must be a valid UUID"},
            )
        db.add(
            BOMItem(
                organization_id=current_user.organization_id,
                bom_id=bom.id,
                product_id=item_product_uuid,
                product_name=item.get("product_name") or item.get("name", ""),
                quantity=float(item["quantity"]),
                unit=item.get("unit", "pcs"),
                unit_cost=float(item.get("unit_cost", 0)),
                notes=item.get("notes"),
            )
        )

    await db.commit()
    await db.refresh(bom, ["items"])
    return _bom_dict(bom)


@router.get("/{bom_id}")
async def get_bom(
    bom_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BillOfMaterials).where(
            BillOfMaterials.id == uuid.UUID(bom_id),
            BillOfMaterials.organization_id == current_user.organization_id,
        )
    )
    bom = result.scalar_one_or_none()
    if not bom:
        raise HTTPException(404, "BOM not found")
    await db.refresh(bom, ["items"])
    return _bom_dict(bom)


@router.put("/{bom_id}")
async def update_bom(
    bom_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BillOfMaterials).where(
            BillOfMaterials.id == uuid.UUID(bom_id),
            BillOfMaterials.organization_id == current_user.organization_id,
        )
    )
    bom = result.scalar_one_or_none()
    if not bom:
        raise HTTPException(404, "BOM not found")

    for field in ["product_name", "quantity", "unit", "status", "version", "notes"]:
        if field in payload:
            setattr(bom, field, payload[field])

    # Replace items if provided
    if "items" in payload:
        await db.execute(BOMItem.__table__.delete().where(BOMItem.bom_id == bom.id))
        for item in payload["items"]:
            db.add(
                BOMItem(
                    organization_id=current_user.organization_id,
                    bom_id=bom.id,
                    product_id=uuid.UUID(item["product_id"]),
                    product_name=item["product_name"],
                    quantity=float(item["quantity"]),
                    unit=item.get("unit", "pcs"),
                    unit_cost=float(item.get("unit_cost", 0)),
                    notes=item.get("notes"),
                )
            )

    await db.commit()
    await db.refresh(bom, ["items"])
    return _bom_dict(bom)


@router.delete("/{bom_id}")
async def delete_bom(
    bom_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BillOfMaterials).where(
            BillOfMaterials.id == uuid.UUID(bom_id),
            BillOfMaterials.organization_id == current_user.organization_id,
        )
    )
    bom = result.scalar_one_or_none()
    if not bom:
        raise HTTPException(404, "BOM not found")
    bom.is_deleted = True
    await db.commit()
    return {"deleted": True}
