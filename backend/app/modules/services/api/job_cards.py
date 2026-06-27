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
from app.modules.services.models.services import JobCard, JobCardItem

router = APIRouter()


def _item_dict(i: JobCardItem) -> dict:
    return {
        "id": str(i.id),
        "item_type": i.item_type,
        "name": i.name,
        "description": i.description,
        "qty": i.qty,
        "unit": i.unit,
        "unit_price": i.unit_price,
        "discount": i.discount,
        "line_total": i.line_total,
        "from_inventory": i.from_inventory,
    }


def _job_dict(j: JobCard) -> dict:
    duration = None
    if j.started_at and j.completed_at:
        duration = round((j.completed_at - j.started_at).total_seconds() / 60)
    return {
        "id": str(j.id),
        "job_no": j.job_no,
        "contract_id": str(j.contract_id) if j.contract_id else None,
        "assigned_to_id": str(j.assigned_to_id) if j.assigned_to_id else None,
        "status": j.status,
        "priority": j.priority,
        "customer_name": j.customer_name,
        "customer_phone": j.customer_phone,
        "customer_email": j.customer_email,
        "customer_address": j.customer_address,
        "title": j.title,
        "problem_description": j.problem_description,
        "equipment_name": j.equipment_name,
        "equipment_serial": j.equipment_serial,
        "equipment_model": j.equipment_model,
        "reported_date": j.reported_date.isoformat() if j.reported_date else None,
        "scheduled_date": j.scheduled_date.isoformat() if j.scheduled_date else None,
        "started_at": j.started_at.isoformat() if j.started_at else None,
        "completed_at": j.completed_at.isoformat() if j.completed_at else None,
        "duration_minutes": duration,
        "diagnosis": j.diagnosis,
        "resolution": j.resolution,
        "technician_notes": j.technician_notes,
        "is_billable": j.is_billable,
        "labour_cost": j.labour_cost,
        "parts_cost": j.parts_cost,
        "travel_cost": j.travel_cost,
        "other_cost": j.other_cost,
        "discount": j.discount,
        "tax_amount": j.tax_amount,
        "total_amount": j.total_amount,
        "invoice_no": j.invoice_no,
        "is_invoiced": j.is_invoiced,
        "customer_rating": j.customer_rating,
        "customer_feedback": j.customer_feedback,
        "items": [_item_dict(i) for i in (j.items or [])],
        "created_at": j.created_at.isoformat() if j.created_at else None,
    }


async def _next_no(org_id, db) -> str:
    count = await db.scalar(select(func.count()).where(JobCard.organization_id == org_id, JobCard.deleted_at.is_(None)))
    return f"JC-{(count or 0) + 1:04d}"


@router.get("")
async def list_jobs(
    search: Optional[str] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assigned_to_id: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(JobCard)
        .options(selectinload(JobCard.items))
        .where(
            JobCard.organization_id == current_user.organization_id,
            JobCard.deleted_at.is_(None),
        )
    )
    if search:
        q = q.where(
            or_(
                JobCard.customer_name.ilike(f"%{search}%"),
                JobCard.title.ilike(f"%{search}%"),
                JobCard.job_no.ilike(f"%{search}%"),
            )
        )
    if status:
        q = q.where(JobCard.status == status)
    if priority:
        q = q.where(JobCard.priority == priority)
    if assigned_to_id:
        q = q.where(JobCard.assigned_to_id == uuid.UUID(assigned_to_id))
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(JobCard.created_at.desc()).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_job_dict(j) for j in rows]}


@router.post("")
async def create_job(data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    allowed = [
        "contract_id",
        "assigned_to_id",
        "status",
        "priority",
        "customer_name",
        "customer_phone",
        "customer_email",
        "customer_address",
        "title",
        "problem_description",
        "equipment_name",
        "equipment_serial",
        "equipment_model",
        "reported_date",
        "scheduled_date",
        "is_billable",
        "notes",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    if kwargs.get("contract_id"):
        kwargs["contract_id"] = uuid.UUID(kwargs["contract_id"])
    if kwargs.get("assigned_to_id"):
        kwargs["assigned_to_id"] = uuid.UUID(kwargs["assigned_to_id"])
    for dk in ("reported_date", "scheduled_date"):
        if kwargs.get(dk):
            kwargs[dk] = date.fromisoformat(kwargs[dk])
    if "reported_date" not in kwargs:
        kwargs["reported_date"] = datetime.now(timezone.utc).date()
    no = await _next_no(current_user.organization_id, db)
    j = JobCard(organization_id=current_user.organization_id, job_no=no, **kwargs)
    db.add(j)
    await db.commit()
    await db.refresh(j)
    return _job_dict(j)


@router.get("/{job_id}")
async def get_job(job_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(JobCard).options(selectinload(JobCard.items)).where(JobCard.id == uuid.UUID(job_id))
    )
    j = result.scalar_one_or_none()
    if not j or j.organization_id != current_user.organization_id or j.deleted_at:
        raise HTTPException(404)
    return _job_dict(j)


@router.put("/{job_id}")
async def update_job(
    job_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(JobCard).options(selectinload(JobCard.items)).where(JobCard.id == uuid.UUID(job_id))
    )
    j = result.scalar_one_or_none()
    if not j or j.organization_id != current_user.organization_id or j.deleted_at:
        raise HTTPException(404)

    # Auto timestamps
    if data.get("status") == "in_progress" and not j.started_at:
        j.started_at = datetime.now(timezone.utc)
    if data.get("status") == "completed" and not j.completed_at:
        j.completed_at = datetime.now(timezone.utc)

    for k, v in data.items():
        if k == "items":
            # Replace items
            for old in j.items:
                await db.delete(old)
            for item_data in v:
                qty = float(item_data.get("qty", 1))
                price = float(item_data.get("unit_price", 0))
                disc = float(item_data.get("discount", 0))
                line_total = round(qty * price * (1 - disc / 100), 2)
                item = JobCardItem(
                    organization_id=current_user.organization_id,
                    job_card_id=j.id,
                    item_type=item_data.get("item_type", "labour"),
                    name=item_data["name"],
                    description=item_data.get("description"),
                    qty=qty,
                    unit=item_data.get("unit", "unit"),
                    unit_price=price,
                    discount=disc,
                    line_total=line_total,
                    from_inventory=item_data.get("from_inventory", False),
                )
                db.add(item)
            # Recalculate costs
            items_list = data["items"]
            j.labour_cost = sum(float(i.get("line_total", 0)) for i in items_list if i.get("item_type") == "labour")
            j.parts_cost = sum(float(i.get("line_total", 0)) for i in items_list if i.get("item_type") == "part")
            j.travel_cost = sum(float(i.get("line_total", 0)) for i in items_list if i.get("item_type") == "travel")
            subtotal = sum(float(i.get("line_total", 0)) for i in items_list)
            j.discount = float(data.get("discount", j.discount))
            j.tax_amount = float(data.get("tax_amount", j.tax_amount))
            j.total_amount = round(subtotal - j.discount + j.tax_amount, 2)
        elif hasattr(j, k) and k not in ("id", "organization_id", "job_no", "created_at", "deleted_at"):
            if k in ("reported_date", "scheduled_date") and v:
                v = date.fromisoformat(v)
            elif k in ("started_at", "completed_at") and v:
                v = datetime.fromisoformat(v)
            setattr(j, k, v)

    await db.commit()
    await db.refresh(j)
    return _job_dict(j)


@router.delete("/{job_id}")
async def delete_job(job_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    j = await db.get(JobCard, uuid.UUID(job_id))
    if not j or j.organization_id != current_user.organization_id or j.deleted_at:
        raise HTTPException(404)
    j.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
