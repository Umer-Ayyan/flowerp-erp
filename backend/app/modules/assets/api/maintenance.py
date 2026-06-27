from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional
import uuid
from datetime import datetime, timezone, date, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.assets.models.assets import AssetMaintenance, Asset

router = APIRouter()


def _maint_dict(m: AssetMaintenance) -> dict:
    return {
        "id": str(m.id),
        "asset_id": str(m.asset_id),
        "maintenance_type": m.maintenance_type,
        "status": m.status,
        "description": m.description,
        "done_by": m.done_by,
        "cost": m.cost,
        "scheduled_date": m.scheduled_date.isoformat() if m.scheduled_date else None,
        "completed_date": m.completed_date.isoformat() if m.completed_date else None,
        "next_maintenance_date": m.next_maintenance_date.isoformat() if m.next_maintenance_date else None,
        "findings": m.findings,
        "parts_replaced": m.parts_replaced,
        "is_overdue": (m.status == "pending" and m.scheduled_date < datetime.now(timezone.utc).date()),
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


@router.get("")
async def list_maintenance(
    asset_id: Optional[str] = None,
    status: Optional[str] = None,
    upcoming_days: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(AssetMaintenance).where(
        AssetMaintenance.organization_id == current_user.organization_id,
        AssetMaintenance.deleted_at.is_(None),
    )
    if asset_id:
        q = q.where(AssetMaintenance.asset_id == uuid.UUID(asset_id))
    if status:
        q = q.where(AssetMaintenance.status == status)
    if upcoming_days is not None:
        cutoff = datetime.now(timezone.utc).date() + timedelta(days=upcoming_days)
        q = q.where(AssetMaintenance.scheduled_date <= cutoff, AssetMaintenance.status == "pending")
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(AssetMaintenance.scheduled_date).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_maint_dict(m) for m in rows]}


@router.post("")
async def create_maintenance(
    data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    allowed = [
        "asset_id",
        "maintenance_type",
        "status",
        "description",
        "done_by",
        "cost",
        "scheduled_date",
        "completed_date",
        "next_maintenance_date",
        "findings",
        "parts_replaced",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    if kwargs.get("asset_id"):
        kwargs["asset_id"] = uuid.UUID(kwargs["asset_id"])
    for dk in ("scheduled_date", "completed_date", "next_maintenance_date"):
        if kwargs.get(dk):
            kwargs[dk] = date.fromisoformat(kwargs[dk])
    m = AssetMaintenance(organization_id=current_user.organization_id, **kwargs)
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return _maint_dict(m)


@router.put("/{maint_id}")
async def update_maintenance(
    maint_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    m = await db.get(AssetMaintenance, uuid.UUID(maint_id))
    if not m or m.organization_id != current_user.organization_id or m.deleted_at:
        raise HTTPException(404)
    for k, v in data.items():
        if hasattr(m, k) and k not in ("id", "organization_id", "created_at", "deleted_at"):
            if k in ("scheduled_date", "completed_date", "next_maintenance_date") and v:
                v = date.fromisoformat(v)
            setattr(m, k, v)
    # If completed, update asset status back to active
    if data.get("status") == "done":
        asset = await db.get(Asset, m.asset_id)
        if asset and asset.status == "maintenance":
            asset.status = "active"
    await db.commit()
    return _maint_dict(m)


@router.delete("/{maint_id}")
async def delete_maintenance(
    maint_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    m = await db.get(AssetMaintenance, uuid.UUID(maint_id))
    if not m or m.organization_id != current_user.organization_id:
        raise HTTPException(404)
    m.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
