"""Freight Invoice / Debit Note API."""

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
from app.modules.freight.models.freight_invoice import FreightInvoice, InvoiceStatus, InvoiceType

router = APIRouter(prefix="/freight-invoices", tags=["Freight Invoices"])


def _org(u: User):
    if not u.organization_id:
        raise HTTPException(403, "No organization")
    return u.organization_id


def _auto_inv_no() -> str:
    y = datetime.now().strftime("%y%m")
    s = "".join(random.choices(string.digits, k=4))
    return f"FI-{y}{s}"


def _idict(i: FreightInvoice) -> dict:
    return {
        "id": str(i.id),
        "invoice_no": i.invoice_no,
        "invoice_type": i.invoice_type,
        "status": i.status,
        "job_no": i.job_no,
        "shipment_ref": i.shipment_ref,
        "quotation_ref": i.quotation_ref,
        "billed_to_name": i.billed_to_name,
        "billed_to_address": i.billed_to_address,
        "billed_to_email": i.billed_to_email,
        "origin": i.origin,
        "destination": i.destination,
        "bl_awb": i.bl_awb,
        "carrier": i.carrier,
        "line_items": i.line_items or [],
        "subtotal": float(i.subtotal) if i.subtotal else None,
        "tax_rate": float(i.tax_rate) if i.tax_rate else None,
        "tax_amount": float(i.tax_amount) if i.tax_amount else None,
        "total_amount": float(i.total_amount) if i.total_amount else None,
        "paid_amount": float(i.paid_amount) if i.paid_amount else 0,
        "balance_due": float(i.balance_due) if i.balance_due else None,
        "currency": i.currency,
        "issue_date": i.issue_date.isoformat() if i.issue_date else None,
        "due_date": i.due_date.isoformat() if i.due_date else None,
        "paid_date": i.paid_date.isoformat() if i.paid_date else None,
        "notes": i.notes,
        "payment_terms": i.payment_terms,
        "created_at": i.created_at.isoformat() if i.created_at else None,
        # Frontend-friendly aliases
        "customer_name": i.billed_to_name,
        "job_ref": i.job_no,
    }


class InvoiceCreate(BaseModel):
    invoice_no: Optional[str] = None
    invoice_type: InvoiceType = InvoiceType.FREIGHT_INVOICE
    status: InvoiceStatus = InvoiceStatus.DRAFT
    job_no: Optional[str] = None
    job_ref: Optional[str] = None  # alias for job_no (frontend)
    shipment_ref: Optional[str] = None
    quotation_ref: Optional[str] = None
    billed_to_name: Optional[str] = None
    customer_name: Optional[str] = None  # alias for billed_to_name (frontend)
    billed_to_address: Optional[str] = None
    billed_to_email: Optional[str] = None
    origin: Optional[str] = None
    destination: Optional[str] = None
    bl_awb: Optional[str] = None
    carrier: Optional[str] = None
    line_items: Optional[list] = None
    subtotal: Optional[float] = None
    tax_rate: Optional[float] = None
    tax_amount: Optional[float] = None
    total_amount: Optional[float] = None
    paid_amount: Optional[float] = None
    balance_due: Optional[float] = None
    currency: str = "USD"
    issue_date: Optional[datetime] = None
    due_date: Optional[datetime] = None
    paid_date: Optional[datetime] = None
    notes: Optional[str] = None
    payment_terms: Optional[str] = None


@router.get("")
async def list_invoices(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[InvoiceStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(FreightInvoice).where(FreightInvoice.organization_id == org_id, FreightInvoice.is_deleted == False)
    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                FreightInvoice.invoice_no.ilike(like),
                FreightInvoice.billed_to_name.ilike(like),
                FreightInvoice.job_no.ilike(like),
                FreightInvoice.shipment_ref.ilike(like),
            )
        )
    if status:
        q = q.where(FreightInvoice.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(FreightInvoice.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_idict(i) for i in items]}


@router.post("", status_code=201)
async def create_invoice(
    data: InvoiceCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    inv_no = data.invoice_no or _auto_inv_no()
    payload = data.model_dump(exclude={"invoice_no"}, exclude_none=True)
    # Normalize aliased fields
    payload["billed_to_name"] = payload.pop("customer_name", None) or payload.get("billed_to_name")
    payload["job_no"] = payload.pop("job_ref", None) or payload.get("job_no")
    # Remove alias keys not in model
    for f in ["customer_name", "job_ref"]:
        payload.pop(f, None)
    # Auto-calc from line_items if no total
    if not payload.get("total_amount") and payload.get("line_items"):
        payload["total_amount"] = sum(
            float(li.get("quantity", 1)) * float(li.get("unit_price", 0)) for li in payload["line_items"]
        )
    if not payload.get("subtotal"):
        payload["subtotal"] = payload.get("total_amount")
    # Auto-calc balance
    if payload.get("total_amount") is not None:
        paid = payload.get("paid_amount") or 0
        payload["balance_due"] = (payload["total_amount"] or 0) - paid
    inv = FreightInvoice(organization_id=org_id, invoice_no=inv_no, **payload)
    db.add(inv)
    await db.commit()
    await db.refresh(inv)
    return _idict(inv)


@router.get("/{inv_id}")
async def get_invoice(
    inv_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(
        select(FreightInvoice).where(FreightInvoice.id == inv_id, FreightInvoice.organization_id == org_id)
    )
    i = result.scalar_one_or_none()
    if not i:
        raise HTTPException(404, "Invoice not found")
    return _idict(i)


@router.patch("/{inv_id}")
async def update_invoice(
    inv_id: uuid.UUID,
    data: InvoiceCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(FreightInvoice).where(FreightInvoice.id == inv_id, FreightInvoice.organization_id == org_id)
    )
    i = result.scalar_one_or_none()
    if not i:
        raise HTTPException(404, "Invoice not found")
    updates = data.model_dump(exclude_unset=True, exclude={"invoice_no"})
    if "total_amount" in updates:
        paid = updates.get("paid_amount") or float(i.paid_amount or 0)
        updates["balance_due"] = (updates["total_amount"] or 0) - paid
    for k, v in updates.items():
        setattr(i, k, v)
    await db.commit()
    await db.refresh(i)
    return _idict(i)


@router.delete("/{inv_id}", status_code=204)
async def delete_invoice(
    inv_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(
        select(FreightInvoice).where(FreightInvoice.id == inv_id, FreightInvoice.organization_id == org_id)
    )
    i = result.scalar_one_or_none()
    if not i:
        raise HTTPException(404, "Not found")
    i.is_deleted = True
    await db.commit()
