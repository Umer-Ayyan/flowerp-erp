from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional
import uuid
from datetime import datetime, timezone, date

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.crm.models.crm import Lead

router = APIRouter()

PIPELINE_STAGES = [
    {"index": 0, "name": "New", "color": "#6366f1"},
    {"index": 1, "name": "Contacted", "color": "#3b82f6"},
    {"index": 2, "name": "Qualified", "color": "#f59e0b"},
    {"index": 3, "name": "Proposal", "color": "#8b5cf6"},
    {"index": 4, "name": "Negotiation", "color": "#ec4899"},
    {"index": 5, "name": "Won", "color": "#10b981"},
]


def _lead_dict(l: Lead) -> dict:
    return {
        "id": str(l.id),
        "lead_no": l.lead_no,
        "title": l.title,
        "company_name": l.company_name,
        "contact_name": l.contact_name,
        "email": l.email,
        "phone": l.phone,
        "company_id": str(l.company_id) if l.company_id else None,
        "contact_id": str(l.contact_id) if l.contact_id else None,
        "assigned_to_id": str(l.assigned_to_id) if l.assigned_to_id else None,
        "source": l.source,
        "status": l.status,
        "pipeline_stage": l.pipeline_stage,
        "stage_name": PIPELINE_STAGES[l.pipeline_stage]["name"] if l.pipeline_stage < len(PIPELINE_STAGES) else "New",
        "value": l.value,
        "currency": l.currency,
        "probability": l.probability,
        "expected_close_date": l.expected_close_date.isoformat() if l.expected_close_date else None,
        "actual_close_date": l.actual_close_date.isoformat() if l.actual_close_date else None,
        "description": l.description,
        "notes": l.notes,
        "lost_reason": l.lost_reason,
        "tags": l.tags or [],
        "weighted_value": round(l.value * l.probability / 100, 2),
        "created_at": l.created_at.isoformat() if l.created_at else None,
    }


async def _next_lead_no(org_id, db: AsyncSession) -> str:
    count = await db.scalar(select(func.count()).where(Lead.organization_id == org_id, Lead.deleted_at.is_(None)))
    return f"LEAD-{(count or 0) + 1:04d}"


@router.get("")
async def list_leads(
    search: Optional[str] = None,
    status: Optional[str] = None,
    source: Optional[str] = None,
    stage: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Lead).where(
        Lead.organization_id == current_user.organization_id,
        Lead.deleted_at.is_(None),
    )
    if search:
        q = q.where(
            or_(
                Lead.title.ilike(f"%{search}%"),
                Lead.company_name.ilike(f"%{search}%"),
                Lead.contact_name.ilike(f"%{search}%"),
                Lead.email.ilike(f"%{search}%"),
            )
        )
    if status:
        q = q.where(Lead.status == status)
    if source:
        q = q.where(Lead.source == source)
    if stage is not None:
        q = q.where(Lead.pipeline_stage == stage)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(Lead.created_at.desc()).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_lead_dict(l) for l in rows]}


@router.get("/pipeline")
async def get_pipeline(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Kanban pipeline view — leads grouped by stage, excluding won/lost."""
    rows = (
        (
            await db.execute(
                select(Lead)
                .where(
                    Lead.organization_id == current_user.organization_id,
                    Lead.deleted_at.is_(None),
                    Lead.status.notin_(["won", "lost"]),
                )
                .order_by(Lead.pipeline_stage, Lead.created_at.desc())
            )
        )
        .scalars()
        .all()
    )

    stages = []
    for s in PIPELINE_STAGES:
        stage_leads = [_lead_dict(l) for l in rows if l.pipeline_stage == s["index"]]
        stages.append(
            {
                **s,
                "leads": stage_leads,
                "count": len(stage_leads),
                "total_value": sum(l["value"] for l in stage_leads),
                "weighted_value": sum(l["weighted_value"] for l in stage_leads),
            }
        )
    return {"stages": stages}


@router.post("")
async def create_lead(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    allowed = [
        "title",
        "company_name",
        "contact_name",
        "email",
        "phone",
        "company_id",
        "contact_id",
        "assigned_to_id",
        "source",
        "status",
        "pipeline_stage",
        "value",
        "currency",
        "probability",
        "expected_close_date",
        "description",
        "notes",
        "tags",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    for fk in ("company_id", "contact_id", "assigned_to_id"):
        if kwargs.get(fk):
            kwargs[fk] = uuid.UUID(kwargs[fk])
    if "expected_close_date" in kwargs and kwargs["expected_close_date"]:
        kwargs["expected_close_date"] = date.fromisoformat(kwargs["expected_close_date"])
    lead_no = await _next_lead_no(current_user.organization_id, db)
    l = Lead(organization_id=current_user.organization_id, lead_no=lead_no, **kwargs)
    db.add(l)
    await db.commit()
    await db.refresh(l)
    return _lead_dict(l)


@router.get("/{lead_id}")
async def get_lead(lead_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    l = await db.get(Lead, uuid.UUID(lead_id))
    if not l or l.organization_id != current_user.organization_id or l.deleted_at:
        raise HTTPException(404, "Lead not found")
    return _lead_dict(l)


@router.put("/{lead_id}")
async def update_lead(
    lead_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    l = await db.get(Lead, uuid.UUID(lead_id))
    if not l or l.organization_id != current_user.organization_id or l.deleted_at:
        raise HTTPException(404, "Lead not found")
    for k, v in data.items():
        if hasattr(l, k) and k not in ("id", "organization_id", "lead_no", "created_at", "deleted_at"):
            if k in ("company_id", "contact_id", "assigned_to_id") and v:
                v = uuid.UUID(v)
            elif k in ("expected_close_date", "actual_close_date") and v:
                v = date.fromisoformat(v)
            setattr(l, k, v)
    # Auto-set actual_close_date when won/lost
    if data.get("status") in ("won", "lost") and not l.actual_close_date:
        l.actual_close_date = datetime.now(timezone.utc).date()
    await db.commit()
    await db.refresh(l)
    return _lead_dict(l)


@router.delete("/{lead_id}")
async def delete_lead(lead_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    l = await db.get(Lead, uuid.UUID(lead_id))
    if not l or l.organization_id != current_user.organization_id or l.deleted_at:
        raise HTTPException(404, "Lead not found")
    l.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
