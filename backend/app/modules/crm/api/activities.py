from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional
import uuid
from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.crm.models.crm import CRMActivity, ActivityStatus

router = APIRouter()


def _activity_dict(a: CRMActivity) -> dict:
    return {
        "id": str(a.id),
        "lead_id": str(a.lead_id) if a.lead_id else None,
        "contact_id": str(a.contact_id) if a.contact_id else None,
        "assigned_to_id": str(a.assigned_to_id) if a.assigned_to_id else None,
        "activity_type": a.activity_type,
        "status": a.status,
        "subject": a.subject,
        "description": a.description,
        "outcome": a.outcome,
        "due_date": a.due_date.isoformat() if a.due_date else None,
        "completed_at": a.completed_at.isoformat() if a.completed_at else None,
        "duration_minutes": a.duration_minutes,
        "is_overdue": (a.status == ActivityStatus.PENDING and a.due_date and a.due_date < datetime.now(timezone.utc)),
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


@router.get("")
async def list_activities(
    lead_id: Optional[str] = None,
    contact_id: Optional[str] = None,
    status: Optional[str] = None,
    activity_type: Optional[str] = None,
    upcoming_days: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(CRMActivity).where(
        CRMActivity.organization_id == current_user.organization_id,
        CRMActivity.deleted_at.is_(None),
    )
    if lead_id:
        q = q.where(CRMActivity.lead_id == uuid.UUID(lead_id))
    if contact_id:
        q = q.where(CRMActivity.contact_id == uuid.UUID(contact_id))
    if status:
        q = q.where(CRMActivity.status == status)
    if activity_type:
        q = q.where(CRMActivity.activity_type == activity_type)
    if upcoming_days is not None:
        cutoff = datetime.now(timezone.utc) + timedelta(days=upcoming_days)
        q = q.where(CRMActivity.due_date <= cutoff, CRMActivity.status == "pending")
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (
        (await db.execute(q.order_by(CRMActivity.due_date.asc().nullslast()).offset(skip).limit(limit))).scalars().all()
    )
    return {"total": total, "items": [_activity_dict(a) for a in rows]}


@router.post("")
async def create_activity(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    allowed = [
        "lead_id",
        "contact_id",
        "assigned_to_id",
        "activity_type",
        "status",
        "subject",
        "description",
        "due_date",
        "duration_minutes",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    for fk in ("lead_id", "contact_id", "assigned_to_id"):
        if kwargs.get(fk):
            kwargs[fk] = uuid.UUID(kwargs[fk])
    if "due_date" in kwargs and kwargs["due_date"]:
        kwargs["due_date"] = datetime.fromisoformat(kwargs["due_date"])
    a = CRMActivity(organization_id=current_user.organization_id, **kwargs)
    db.add(a)
    await db.commit()
    await db.refresh(a)
    return _activity_dict(a)


@router.put("/{activity_id}")
async def update_activity(
    activity_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    a = await db.get(CRMActivity, uuid.UUID(activity_id))
    if not a or a.organization_id != current_user.organization_id or a.deleted_at:
        raise HTTPException(404, "Activity not found")
    for k, v in data.items():
        if hasattr(a, k) and k not in ("id", "organization_id", "created_at", "deleted_at"):
            if k in ("lead_id", "contact_id", "assigned_to_id") and v:
                v = uuid.UUID(v)
            elif k in ("due_date", "completed_at") and v:
                v = datetime.fromisoformat(v)
            setattr(a, k, v)
    # Auto-set completed_at
    if data.get("status") == "done" and not a.completed_at:
        a.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(a)
    return _activity_dict(a)


@router.delete("/{activity_id}")
async def delete_activity(
    activity_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    a = await db.get(CRMActivity, uuid.UUID(activity_id))
    if not a or a.organization_id != current_user.organization_id or a.deleted_at:
        raise HTTPException(404, "Activity not found")
    a.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
