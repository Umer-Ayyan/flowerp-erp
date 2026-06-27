from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
from typing import Optional
import uuid
from datetime import datetime, timezone, date

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.assets.models.assets import Asset

router = APIRouter()


def _asset_dict(a: Asset, category_name: str | None = None) -> dict:
    return {
        "id": str(a.id),
        "asset_code": a.asset_code,
        "name": a.name,
        "description": a.description,
        "category_id": str(a.category_id) if a.category_id else None,
        "category_name": category_name or (a.category.name if a.category else None),
        "status": a.status,
        "purchase_date": a.purchase_date.isoformat() if a.purchase_date else None,
        "purchase_price": a.purchase_price,
        "supplier": a.supplier,
        "invoice_no": a.invoice_no,
        "current_value": a.current_value,
        "accumulated_depreciation": a.accumulated_depreciation,
        "last_depreciation_date": a.last_depreciation_date.isoformat() if a.last_depreciation_date else None,
        "location": a.location,
        "department": a.department,
        "assigned_to_id": str(a.assigned_to_id) if a.assigned_to_id else None,
        "serial_number": a.serial_number,
        "model_number": a.model_number,
        "brand": a.brand,
        "warranty_expiry": a.warranty_expiry.isoformat() if a.warranty_expiry else None,
        "disposal_date": a.disposal_date.isoformat() if a.disposal_date else None,
        "disposal_value": a.disposal_value,
        "notes": a.notes,
        "image_url": a.image_url,
        "is_warranty_active": (
            a.warranty_expiry is not None and a.warranty_expiry >= datetime.now(timezone.utc).date()
        ),
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


async def _next_code(org_id, db) -> str:
    count = await db.scalar(select(func.count()).where(Asset.organization_id == org_id, Asset.deleted_at.is_(None)))
    return f"AST-{(count or 0) + 1:04d}"


@router.get("")
async def list_assets(
    search: Optional[str] = None,
    category_id: Optional[str] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Asset)
        .options(selectinload(Asset.category))
        .where(
            Asset.organization_id == current_user.organization_id,
            Asset.deleted_at.is_(None),
        )
    )
    if search:
        q = q.where(
            or_(
                Asset.name.ilike(f"%{search}%"),
                Asset.asset_code.ilike(f"%{search}%"),
                Asset.serial_number.ilike(f"%{search}%"),
            )
        )
    if category_id:
        q = q.where(Asset.category_id == uuid.UUID(category_id))
    if status:
        q = q.where(Asset.status == status)
    if department:
        q = q.where(Asset.department.ilike(f"%{department}%"))
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(Asset.asset_code).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_asset_dict(a) for a in rows]}


@router.post("")
async def create_asset(data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    allowed = [
        "name",
        "description",
        "category_id",
        "status",
        "purchase_date",
        "purchase_price",
        "supplier",
        "invoice_no",
        "location",
        "department",
        "serial_number",
        "model_number",
        "brand",
        "warranty_expiry",
        "notes",
        "image_url",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    if kwargs.get("category_id"):
        kwargs["category_id"] = uuid.UUID(kwargs["category_id"])
    if kwargs.get("purchase_date"):
        kwargs["purchase_date"] = date.fromisoformat(kwargs["purchase_date"])
    if kwargs.get("warranty_expiry"):
        kwargs["warranty_expiry"] = date.fromisoformat(kwargs["warranty_expiry"])
    asset_code = data.get("asset_code") or await _next_code(current_user.organization_id, db)
    purchase_price = float(kwargs.get("purchase_price", 0))
    a = Asset(
        organization_id=current_user.organization_id,
        asset_code=asset_code,
        current_value=purchase_price,
        **kwargs,
    )
    db.add(a)
    await db.commit()
    await db.refresh(a)
    return _asset_dict(a)


@router.get("/{asset_id}")
async def get_asset(asset_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Asset).options(selectinload(Asset.category)).where(Asset.id == uuid.UUID(asset_id))
    )
    a = result.scalar_one_or_none()
    if not a or a.organization_id != current_user.organization_id or a.deleted_at:
        raise HTTPException(404, "Asset not found")
    return _asset_dict(a)


@router.put("/{asset_id}")
async def update_asset(
    asset_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    a = await db.get(Asset, uuid.UUID(asset_id))
    if not a or a.organization_id != current_user.organization_id or a.deleted_at:
        raise HTTPException(404)
    for k, v in data.items():
        if hasattr(a, k) and k not in ("id", "organization_id", "created_at", "deleted_at", "accumulated_depreciation"):
            if k == "category_id" and v:
                v = uuid.UUID(v)
            elif k in ("purchase_date", "warranty_expiry", "disposal_date", "last_depreciation_date") and v:
                v = date.fromisoformat(v)
            setattr(a, k, v)
    await db.commit()
    await db.refresh(a)
    return _asset_dict(a)


@router.delete("/{asset_id}")
async def delete_asset(
    asset_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    a = await db.get(Asset, uuid.UUID(asset_id))
    if not a or a.organization_id != current_user.organization_id or a.deleted_at:
        raise HTTPException(404)
    a.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
