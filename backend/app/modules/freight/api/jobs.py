"""Job Orders API."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid
import random
import string

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.freight.models.job_order import JobOrder, JobStatus, JobType

router = APIRouter(prefix="/jobs", tags=["Job Orders"])


def _org(u: User):
    if not u.organization_id:
        raise HTTPException(403, "No organization")
    return u.organization_id


def _auto_job_no() -> str:
    y = datetime.now().strftime("%y")
    s = "".join(random.choices(string.digits, k=5))
    return f"JOB-{y}{s}"


def _jdict(j: JobOrder) -> dict:
    return {
        "id": str(j.id),
        "job_no": j.job_no,
        "job_type": j.job_type,
        "status": j.status,
        "shipment_ref": j.shipment_ref,
        "declaration_no": j.declaration_no,
        "quotation_ref": j.quotation_ref,
        "customer_name": j.customer_name,
        "customer_ref": j.customer_ref,
        "shipper_name": j.shipper_name,
        "consignee_name": j.consignee_name,
        "agent_name": j.agent_name,
        "mode": j.mode,
        "carrier": j.carrier,
        "vessel_flight": j.vessel_flight,
        "origin_port": j.origin_port,
        "destination_port": j.destination_port,
        "origin_country": j.origin_country,
        "destination_country": j.destination_country,
        "description": j.description,
        "packages": j.packages,
        "gross_weight_kg": float(j.gross_weight_kg) if j.gross_weight_kg else None,
        "volume_cbm": float(j.volume_cbm) if j.volume_cbm else None,
        "chargeable_weight": float(j.chargeable_weight) if j.chargeable_weight else None,
        "etd": j.etd.isoformat() if j.etd else None,
        "eta": j.eta.isoformat() if j.eta else None,
        "selling_total": float(j.selling_total) if j.selling_total else None,
        "buying_total": float(j.buying_total) if j.buying_total else None,
        "profit": float(j.profit) if j.profit else None,
        "currency": j.currency,
        "charges": j.charges or [],
        "assigned_to": j.assigned_to,
        "internal_notes": j.internal_notes,
        "created_at": j.created_at.isoformat() if j.created_at else None,
        "updated_at": j.updated_at.isoformat() if j.updated_at else None,
    }


class JobCreate(BaseModel):
    job_no: Optional[str] = None
    job_type: JobType
    status: JobStatus = JobStatus.DRAFT
    shipment_ref: Optional[str] = None
    declaration_no: Optional[str] = None
    quotation_ref: Optional[str] = None
    customer_name: Optional[str] = None
    customer_ref: Optional[str] = None
    shipper_name: Optional[str] = None
    consignee_name: Optional[str] = None
    agent_name: Optional[str] = None
    mode: Optional[str] = None
    carrier: Optional[str] = None
    vessel_flight: Optional[str] = None
    origin_port: Optional[str] = None
    destination_port: Optional[str] = None
    origin_country: Optional[str] = None
    destination_country: Optional[str] = None
    description: Optional[str] = None
    packages: Optional[int] = None
    gross_weight_kg: Optional[float] = None
    volume_cbm: Optional[float] = None
    chargeable_weight: Optional[float] = None
    etd: Optional[datetime] = None
    eta: Optional[datetime] = None
    selling_total: Optional[float] = None
    buying_total: Optional[float] = None
    profit: Optional[float] = None
    currency: str = "USD"
    charges: Optional[list] = None
    assigned_to: Optional[str] = None
    internal_notes: Optional[str] = None


@router.get("")
async def list_jobs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[JobStatus] = None,
    job_type: Optional[JobType] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(JobOrder).where(JobOrder.organization_id == org_id, JobOrder.is_deleted == False)
    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                JobOrder.job_no.ilike(like),
                JobOrder.customer_name.ilike(like),
                JobOrder.shipment_ref.ilike(like),
                JobOrder.consignee_name.ilike(like),
            )
        )
    if status:
        q = q.where(JobOrder.status == status)
    if job_type:
        q = q.where(JobOrder.job_type == job_type)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(JobOrder.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_jdict(j) for j in items]}


@router.post("", status_code=201)
async def create_job(
    data: JobCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    job_no = data.job_no or _auto_job_no()
    payload = data.model_dump(exclude={"job_no"}, exclude_none=True)
    # Auto-calc selling/buying totals from charges if not provided
    if not payload.get("selling_total") and payload.get("charges"):
        payload["selling_total"] = sum(float(c.get("sell", 0)) for c in payload["charges"])
    if not payload.get("buying_total") and payload.get("charges"):
        payload["buying_total"] = sum(float(c.get("buy", 0)) for c in payload["charges"])
    # Auto-calc profit
    if payload.get("selling_total") and payload.get("buying_total"):
        payload["profit"] = (payload["selling_total"] or 0) - (payload["buying_total"] or 0)
    j = JobOrder(organization_id=org_id, job_no=job_no, **payload)
    db.add(j)
    await db.commit()
    await db.refresh(j)
    return _jdict(j)


@router.get("/{job_id}")
async def get_job(
    job_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(
        select(JobOrder).where(JobOrder.id == job_id, JobOrder.organization_id == org_id, JobOrder.is_deleted == False)
    )
    j = result.scalar_one_or_none()
    if not j:
        raise HTTPException(404, "Job not found")
    return _jdict(j)


@router.patch("/{job_id}")
async def update_job(
    job_id: uuid.UUID,
    data: JobCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(JobOrder).where(JobOrder.id == job_id, JobOrder.organization_id == org_id))
    j = result.scalar_one_or_none()
    if not j:
        raise HTTPException(404, "Job not found")
    updates = data.model_dump(exclude_unset=True, exclude={"job_no"})
    if "selling_total" in updates and "buying_total" in updates:
        updates["profit"] = (updates.get("selling_total") or 0) - (updates.get("buying_total") or 0)
    for k, v in updates.items():
        setattr(j, k, v)
    await db.commit()
    await db.refresh(j)
    return _jdict(j)


@router.delete("/{job_id}", status_code=204)
async def delete_job(
    job_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(select(JobOrder).where(JobOrder.id == job_id, JobOrder.organization_id == org_id))
    j = result.scalar_one_or_none()
    if not j:
        raise HTTPException(404, "Not found")
    j.is_deleted = True
    await db.commit()
