"""Quotations & Rate Cards API."""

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
from app.modules.freight.models.quotation import Quotation, QuoteStatus, RateCard

router = APIRouter(tags=["Quotations"])


def _org(u: User):
    if not u.organization_id:
        raise HTTPException(403, "No organization")
    return u.organization_id


def _auto_quote_no() -> str:
    y = datetime.now().strftime("%y%m")
    s = "".join(random.choices(string.digits, k=4))
    return f"QTE-{y}{s}"


def _qdict(q: Quotation) -> dict:
    return {
        "id": str(q.id),
        "quote_no": q.quote_no,
        "status": q.status,
        "customer_name": q.customer_name,
        "customer_email": q.customer_email,
        "customer_ref": q.customer_ref,
        "mode": q.mode,
        "origin_port": q.origin_port,
        "destination_port": q.destination_port,
        "origin_country": q.origin_country,
        "destination_country": q.destination_country,
        "carrier": q.carrier,
        "freight_type": q.freight_type,
        "description": q.description,
        "packages": q.packages,
        "gross_weight_kg": float(q.gross_weight_kg) if q.gross_weight_kg else None,
        "volume_cbm": float(q.volume_cbm) if q.volume_cbm else None,
        "rate_lines": q.rate_lines or [],
        "total_amount": float(q.total_amount) if q.total_amount else None,
        "total_selling": float(q.total_amount) if q.total_amount else None,
        "origin": q.origin_port,
        "destination": q.destination_port,
        "currency": q.currency,
        "valid_until": q.valid_until.isoformat() if q.valid_until else None,
        "transit_days": q.transit_days,
        "notes": q.notes,
        "terms": q.terms,
        "created_at": q.created_at.isoformat() if q.created_at else None,
    }


class QuoteCreate(BaseModel):
    quote_no: Optional[str] = None
    status: QuoteStatus = QuoteStatus.DRAFT
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_ref: Optional[str] = None
    mode: Optional[str] = None
    # Accept both origin/destination (frontend) and origin_port/destination_port (model)
    origin: Optional[str] = None
    destination: Optional[str] = None
    origin_port: Optional[str] = None
    destination_port: Optional[str] = None
    origin_country: Optional[str] = None
    destination_country: Optional[str] = None
    carrier: Optional[str] = None
    incoterms: Optional[str] = None
    freight_type: Optional[str] = None
    description: Optional[str] = None
    packages: Optional[int] = None
    gross_weight_kg: Optional[float] = None
    volume_cbm: Optional[float] = None
    rate_lines: Optional[list] = None
    total_amount: Optional[float] = None
    total_selling: Optional[float] = None  # alias for total_amount
    currency: str = "USD"
    valid_until: Optional[datetime] = None
    transit_days: Optional[int] = None
    notes: Optional[str] = None
    terms: Optional[str] = None


# ── Quotations ────────────────────────────────────────────────────────────────


@router.get("/quotations")
async def list_quotes(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[QuoteStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(Quotation).where(Quotation.organization_id == org_id, Quotation.is_deleted == False)
    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                Quotation.quote_no.ilike(like),
                Quotation.customer_name.ilike(like),
                Quotation.origin_port.ilike(like),
                Quotation.destination_port.ilike(like),
            )
        )
    if status:
        q = q.where(Quotation.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(Quotation.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_qdict(i) for i in items]}


@router.post("/quotations", status_code=201)
async def create_quote(
    data: QuoteCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    qno = data.quote_no or _auto_quote_no()
    payload = data.model_dump(exclude={"quote_no"}, exclude_none=True)
    # Normalize aliased fields
    payload["origin_port"] = payload.pop("origin", None) or payload.get("origin_port")
    payload["destination_port"] = payload.pop("destination", None) or payload.get("destination_port")
    payload["total_amount"] = payload.pop("total_selling", None) or payload.get("total_amount")
    # Auto-calc total from rate_lines if not provided
    if not payload.get("total_amount") and payload.get("rate_lines"):
        payload["total_amount"] = sum(float(r.get("rate", 0)) for r in payload["rate_lines"])
    # Remove fields not in model
    for f in ["incoterms", "origin", "destination", "total_selling"]:
        payload.pop(f, None)
    qt = Quotation(organization_id=org_id, quote_no=qno, **{k: v for k, v in payload.items() if v is not None})
    db.add(qt)
    await db.commit()
    await db.refresh(qt)
    return _qdict(qt)


@router.patch("/quotations/{qid}")
async def update_quote(
    qid: uuid.UUID,
    data: QuoteCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(Quotation).where(Quotation.id == qid, Quotation.organization_id == org_id))
    qt = result.scalar_one_or_none()
    if not qt:
        raise HTTPException(404, "Quote not found")
    for k, v in data.model_dump(exclude_unset=True, exclude={"quote_no"}).items():
        setattr(qt, k, v)
    await db.commit()
    await db.refresh(qt)
    return _qdict(qt)


@router.delete("/quotations/{qid}", status_code=204)
async def delete_quote(
    qid: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(select(Quotation).where(Quotation.id == qid, Quotation.organization_id == org_id))
    qt = result.scalar_one_or_none()
    if not qt:
        raise HTTPException(404, "Not found")
    qt.is_deleted = True
    await db.commit()


# ── Rate Cards ────────────────────────────────────────────────────────────────


def _rcdict(r: RateCard) -> dict:
    return {
        "id": str(r.id),
        "name": r.name,
        "mode": r.mode,
        "carrier": r.carrier,
        "origin_port": r.origin_port,
        "destination_port": r.destination_port,
        "freight_type": r.freight_type,
        "rate_lines": r.rate_lines or [],
        "currency": r.currency,
        "transit_days": r.transit_days,
        "effective_from": r.effective_from.isoformat() if r.effective_from else None,
        "effective_to": r.effective_to.isoformat() if r.effective_to else None,
        "is_active": r.is_active,
        "notes": r.notes,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


class RateCardCreate(BaseModel):
    name: str
    mode: Optional[str] = None
    carrier: Optional[str] = None
    origin_port: Optional[str] = None
    destination_port: Optional[str] = None
    freight_type: Optional[str] = None
    rate_lines: Optional[list] = None
    currency: str = "USD"
    transit_days: Optional[int] = None
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None
    is_active: bool = True
    notes: Optional[str] = None


@router.get("/rate-cards")
async def list_rate_cards(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(RateCard).where(RateCard.organization_id == org_id, RateCard.is_deleted == False)
    items = (await db.execute(q.order_by(RateCard.created_at.desc()))).scalars().all()
    return {"total": len(items), "items": [_rcdict(r) for r in items]}


@router.post("/rate-cards", status_code=201)
async def create_rate_card(
    data: RateCardCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    r = RateCard(organization_id=org_id, **data.model_dump())
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return _rcdict(r)


@router.patch("/rate-cards/{rc_id}")
async def update_rate_card(
    rc_id: uuid.UUID,
    data: RateCardCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(RateCard).where(RateCard.id == rc_id, RateCard.organization_id == org_id))
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Rate card not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(r, k, v)
    await db.commit()
    await db.refresh(r)
    return _rcdict(r)


@router.delete("/rate-cards/{rc_id}", status_code=204)
async def delete_rate_card(
    rc_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(select(RateCard).where(RateCard.id == rc_id, RateCard.organization_id == org_id))
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Not found")
    r.is_deleted = True
    await db.commit()
