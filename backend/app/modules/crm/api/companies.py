from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.crm.models.crm import CRMCompany

router = APIRouter()


def _company_dict(c: CRMCompany) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "industry": c.industry,
        "website": c.website,
        "phone": c.phone,
        "email": c.email,
        "address": c.address,
        "city": c.city,
        "country": c.country,
        "annual_revenue": c.annual_revenue,
        "employee_count": c.employee_count,
        "notes": c.notes,
        "tags": c.tags or [],
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.get("")
async def list_companies(
    search: Optional[str] = None,
    industry: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(CRMCompany).where(
        CRMCompany.organization_id == current_user.organization_id,
        CRMCompany.deleted_at.is_(None),
    )
    if search:
        q = q.where(
            or_(
                CRMCompany.name.ilike(f"%{search}%"),
                CRMCompany.email.ilike(f"%{search}%"),
                CRMCompany.city.ilike(f"%{search}%"),
            )
        )
    if industry:
        q = q.where(CRMCompany.industry == industry)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(CRMCompany.name).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_company_dict(c) for c in rows]}


@router.post("")
async def create_company(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = CRMCompany(
        organization_id=current_user.organization_id,
        **{
            k: v
            for k, v in data.items()
            if k
            in [
                "name",
                "industry",
                "website",
                "phone",
                "email",
                "address",
                "city",
                "country",
                "annual_revenue",
                "employee_count",
                "notes",
                "tags",
            ]
        },
    )
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _company_dict(c)


@router.get("/{company_id}")
async def get_company(
    company_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(CRMCompany, uuid.UUID(company_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Company not found")
    return _company_dict(c)


@router.put("/{company_id}")
async def update_company(
    company_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(CRMCompany, uuid.UUID(company_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Company not found")
    for k, v in data.items():
        if hasattr(c, k) and k not in ("id", "organization_id", "created_at", "deleted_at"):
            setattr(c, k, v)
    await db.commit()
    await db.refresh(c)
    return _company_dict(c)


@router.delete("/{company_id}")
async def delete_company(
    company_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    from datetime import datetime, timezone

    c = await db.get(CRMCompany, uuid.UUID(company_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Company not found")
    c.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
