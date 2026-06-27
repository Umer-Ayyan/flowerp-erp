from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional
import uuid
from datetime import datetime, timezone

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.crm.models.crm import CRMContact

router = APIRouter()


def _contact_dict(c: CRMContact, company_name: str | None = None) -> dict:
    return {
        "id": str(c.id),
        "first_name": c.first_name,
        "last_name": c.last_name,
        "full_name": c.full_name,
        "email": c.email,
        "phone": c.phone,
        "mobile": c.mobile,
        "position": c.position,
        "department": c.department,
        "company_id": str(c.company_id) if c.company_id else None,
        "company_name": company_name or (c.company.name if c.company else None),
        "contact_type": c.contact_type,
        "linkedin": c.linkedin,
        "notes": c.notes,
        "is_primary": c.is_primary,
        "tags": c.tags or [],
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.get("")
async def list_contacts(
    search: Optional[str] = None,
    company_id: Optional[str] = None,
    contact_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload

    q = (
        select(CRMContact)
        .options(selectinload(CRMContact.company))
        .where(
            CRMContact.organization_id == current_user.organization_id,
            CRMContact.deleted_at.is_(None),
        )
    )
    if search:
        q = q.where(
            or_(
                CRMContact.first_name.ilike(f"%{search}%"),
                CRMContact.last_name.ilike(f"%{search}%"),
                CRMContact.email.ilike(f"%{search}%"),
                CRMContact.phone.ilike(f"%{search}%"),
            )
        )
    if company_id:
        q = q.where(CRMContact.company_id == uuid.UUID(company_id))
    if contact_type:
        q = q.where(CRMContact.contact_type == contact_type)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    rows = (await db.execute(q.order_by(CRMContact.first_name).offset(skip).limit(limit))).scalars().all()
    return {"total": total, "items": [_contact_dict(c) for c in rows]}


@router.post("")
async def create_contact(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    allowed = [
        "first_name",
        "last_name",
        "email",
        "phone",
        "mobile",
        "position",
        "department",
        "company_id",
        "contact_type",
        "linkedin",
        "notes",
        "is_primary",
        "tags",
    ]
    kwargs = {k: v for k, v in data.items() if k in allowed}
    if "company_id" in kwargs and kwargs["company_id"]:
        kwargs["company_id"] = uuid.UUID(kwargs["company_id"])
    c = CRMContact(organization_id=current_user.organization_id, **kwargs)
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _contact_dict(c)


@router.get("/{contact_id}")
async def get_contact(
    contact_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(CRMContact).options(selectinload(CRMContact.company)).where(CRMContact.id == uuid.UUID(contact_id))
    )
    c = result.scalar_one_or_none()
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Contact not found")
    return _contact_dict(c)


@router.put("/{contact_id}")
async def update_contact(
    contact_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(CRMContact, uuid.UUID(contact_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Contact not found")
    for k, v in data.items():
        if hasattr(c, k) and k not in ("id", "organization_id", "created_at", "deleted_at"):
            if k == "company_id" and v:
                v = uuid.UUID(v)
            setattr(c, k, v)
    await db.commit()
    await db.refresh(c)
    return _contact_dict(c)


@router.delete("/{contact_id}")
async def delete_contact(
    contact_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(CRMContact, uuid.UUID(contact_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Contact not found")
    c.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
