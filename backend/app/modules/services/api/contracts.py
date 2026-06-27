from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional
import uuid
from datetime import datetime, timezone, date

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.services.models.services import ServiceContract

router = APIRouter()


def _contract_dict(c: ServiceContract) -> dict:
    today = datetime.now(timezone.utc).date()
    return {
        "id": str(c.id),
        "contract_no": c.contract_no,
        "customer_name": c.customer_name,
        "customer_phone": c.customer_phone,
        "customer_email": c.customer_email,
        "customer_address": c.customer_address,
        "contract_type": c.contract_type,
        "status": c.status,
        "title": c.title,
        "description": c.description,
        "scope_of_work": c.scope_of_work,
        "start_date": c.start_date.isoformat() if c.start_date else None,
        "end_date": c.end_date.isoformat() if c.end_date else None,
        "value": c.value,
        "billing_cycle": c.billing_cycle,
        "payment_terms": c.payment_terms,
        "covered_items": c.covered_items or [],
        "inclusions": c.inclusions,
        "exclusions": c.exclusions,
        "visits_per_year": c.visits_per_year,
        "response_time_hours": c.response_time_hours,
        "assigned_team": c.assigned_team,
        "notes": c.notes,
        "days_remaining": (c.end_date - today).days if c.end_date and c.end_date >= today else 0,
        "is_expiring_soon": c.end_date and 0 <= (c.end_date - today).days <= 30,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


async def _next_no(org_id, db) -> str:
    count = await db.scalar(
        select(func.count()).where(ServiceContract.organization_id == org_id, ServiceContract.deleted_at.is_(None))
    )
    return f"SC-{(count or 0) + 1:04d}"


@router.get("")
async def list_contracts(
    search: Optional[str] = None,
    status: Optional[str] = None,
    contract_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(ServiceContract).where(
        ServiceContract.organization_id == current_user.organization_id,
        ServiceContract.deleted_at.is_(None),
    )
    if search:
        q = q.where(
            or_(
                ServiceContract.customer_name.ilike(f"%{search}%"),
                ServiceContract.title.ilike(f"%{search}%"),
                ServiceContract.contract_no.ilike(f"%{search}%"),
            )
        )
    if status:
        q = q.where(ServiceContract.status == status)
    if contract_type:
        q = q.where(ServiceContract.contract_type == contract_type)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(ServiceContract.created_at.desc()).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_contract_dict(c) for c in rows]}


@router.post("")
async def create_contract(
    data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    allowed = [
        "customer_name",
        "customer_phone",
        "customer_email",
        "customer_address",
        "contract_type",
        "status",
        "title",
        "description",
        "scope_of_work",
        "start_date",
        "end_date",
        "value",
        "billing_cycle",
        "payment_terms",
        "covered_items",
        "inclusions",
        "exclusions",
        "visits_per_year",
        "response_time_hours",
        "assigned_team",
        "notes",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    for dk in ("start_date", "end_date"):
        if kwargs.get(dk):
            kwargs[dk] = date.fromisoformat(kwargs[dk])
    no = data.get("contract_no") or await _next_no(current_user.organization_id, db)
    c = ServiceContract(organization_id=current_user.organization_id, contract_no=no, **kwargs)
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _contract_dict(c)


@router.get("/{cid}")
async def get_contract(cid: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    c = await db.get(ServiceContract, uuid.UUID(cid))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404)
    return _contract_dict(c)


@router.put("/{cid}")
async def update_contract(
    cid: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(ServiceContract, uuid.UUID(cid))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404)
    for k, v in data.items():
        if hasattr(c, k) and k not in ("id", "organization_id", "contract_no", "created_at", "deleted_at"):
            if k in ("start_date", "end_date") and v:
                v = date.fromisoformat(v)
            setattr(c, k, v)
    await db.commit()
    return _contract_dict(c)


@router.delete("/{cid}")
async def delete_contract(cid: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    c = await db.get(ServiceContract, uuid.UUID(cid))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404)
    c.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
