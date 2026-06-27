from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.indenting.models.indenting import Principal
from pydantic import BaseModel
from typing import Optional
import uuid

router = APIRouter()


class PrincipalIn(BaseModel):
    name: str
    country: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    commission_rate: float = 5.0
    currency: str = "USD"
    payment_terms: Optional[str] = None
    notes: Optional[str] = None


@router.get("")
async def list_principals(
    search: str = Query("", alias="search"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Principal).where(
        Principal.organization_id == current_user.organization_id,
        Principal.is_deleted == False,
    )
    if search:
        q = q.where(Principal.name.ilike(f"%{search}%"))
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    items = (
        (await db.execute(q.order_by(Principal.name).offset((page - 1) * page_size).limit(page_size))).scalars().all()
    )
    return {"items": [_p(p) for p in items], "total": total, "page": page, "page_size": page_size}


@router.post("", status_code=201)
async def create_principal(
    data: PrincipalIn,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    p = Principal(organization_id=current_user.organization_id, **data.model_dump())
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return _p(p)


@router.get("/{pid}")
async def get_principal(
    pid: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    p = await _get(db, pid, current_user.organization_id)
    return _p(p)


@router.put("/{pid}")
async def update_principal(
    pid: uuid.UUID,
    data: PrincipalIn,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    p = await _get(db, pid, current_user.organization_id)
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    await db.commit()
    await db.refresh(p)
    return _p(p)


@router.delete("/{pid}", status_code=204)
async def delete_principal(
    pid: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    p = await _get(db, pid, current_user.organization_id)
    p.is_deleted = True
    await db.commit()


async def _get(db, pid, org_id):
    r = await db.execute(
        select(Principal).where(Principal.id == pid, Principal.organization_id == org_id, Principal.is_deleted == False)
    )
    p = r.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Principal not found")
    return p


def _p(p: Principal) -> dict:
    return {
        "id": str(p.id),
        "name": p.name,
        "country": p.country,
        "contact_person": p.contact_person,
        "email": p.email,
        "phone": p.phone,
        "commission_rate": float(p.commission_rate),
        "currency": p.currency,
        "payment_terms": p.payment_terms,
        "notes": p.notes,
        "is_active": p.is_active,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }
