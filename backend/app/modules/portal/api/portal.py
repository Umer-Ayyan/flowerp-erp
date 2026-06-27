"""
Customer Portal API
Public-facing endpoints for business clients to view their invoices, orders & payments.
Portal tokens are completely separate from dashboard access_tokens.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Cookie, Response, status
from pydantic import BaseModel as PydanticModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from jose import JWTError, jwt

from app.core.database import get_db
from app.core.config import settings
from app.core.security.auth import verify_password, get_password_hash
from app.modules.auth.models.organization import Organization
from app.modules.auth.models.portal_customer import PortalCustomer
from app.modules.sales.models.customer import Customer
from app.modules.sales.models.invoice import Invoice, InvoiceItem
from app.modules.sales.models.order import SalesOrder

router = APIRouter(prefix="/portal", tags=["Customer Portal"])

PORTAL_TOKEN_EXPIRE_HOURS = 24 * 7  # 7 days


# ─── JWT Helpers ──────────────────────────────────────────────────────────────


def _create_portal_token(org_id: str, customer_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=PORTAL_TOKEN_EXPIRE_HOURS)
    payload = {
        "sub": customer_id,
        "org_id": org_id,
        "portal": True,
        "exp": expire,
        "iat": datetime.now(timezone.utc),
        "type": "portal",
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


def _verify_portal_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("type") != "portal" or not payload.get("portal"):
            return None
        return payload
    except JWTError:
        return None


async def get_portal_customer(
    portal_token: Optional[str] = Cookie(default=None),
    db: AsyncSession = Depends(get_db),
) -> PortalCustomer:
    """Dependency: validates portal_token cookie and returns the PortalCustomer."""
    if not portal_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    payload = _verify_portal_token(portal_token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    customer_id = payload.get("sub")
    result = await db.execute(
        select(PortalCustomer).where(
            PortalCustomer.id == uuid.UUID(customer_id),
            PortalCustomer.is_deleted == False,
            PortalCustomer.is_active,
        )
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Customer account not found")

    return customer


# ─── Schemas ──────────────────────────────────────────────────────────────────


class RegisterRequest(PydanticModel):
    org_slug: str
    email: EmailStr
    name: str
    password: str
    phone: Optional[str] = None


class LoginRequest(PydanticModel):
    org_slug: str
    email: EmailStr
    password: str


class CustomerProfile(PydanticModel):
    id: str
    email: str
    name: str
    phone: Optional[str]
    org_id: str
    last_login: Optional[datetime]

    class Config:
        from_attributes = True


# ─── Auth Endpoints ───────────────────────────────────────────────────────────


@router.post("/register", status_code=201)
async def register(body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    # Look up org by slug
    org_res = await db.execute(
        select(Organization).where(Organization.slug == body.org_slug, Organization.is_deleted == False)
    )
    org = org_res.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    # Check duplicate email per org
    existing = await db.execute(
        select(PortalCustomer).where(
            PortalCustomer.organization_id == org.id,
            PortalCustomer.email == body.email.lower(),
            PortalCustomer.is_deleted == False,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered for this organization")

    customer = PortalCustomer(
        organization_id=org.id,
        email=body.email.lower(),
        name=body.name,
        phone=body.phone,
        password_hash=get_password_hash(body.password),
        is_active=True,
    )
    db.add(customer)
    await db.flush()

    return {"message": "Account created successfully", "email": customer.email}


@router.post("/login")
async def login(body: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    # Look up org
    org_res = await db.execute(
        select(Organization).where(Organization.slug == body.org_slug, Organization.is_deleted == False)
    )
    org = org_res.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    # Find customer
    cust_res = await db.execute(
        select(PortalCustomer).where(
            PortalCustomer.organization_id == org.id,
            PortalCustomer.email == body.email.lower(),
            PortalCustomer.is_deleted == False,
        )
    )
    customer = cust_res.scalar_one_or_none()
    if not customer or not verify_password(body.password, customer.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not customer.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    # Update last login
    customer.last_login = datetime.now(timezone.utc)

    token = _create_portal_token(str(org.id), str(customer.id))

    secure = not settings.DEBUG
    response.set_cookie(
        key="portal_token",
        value=token,
        httponly=True,
        secure=secure,
        samesite="lax",
        max_age=PORTAL_TOKEN_EXPIRE_HOURS * 3600,
        path="/",
    )

    return {
        "message": "Login successful",
        "customer": {"id": str(customer.id), "email": customer.email, "name": customer.name},
        "org": {"id": str(org.id), "name": org.name, "slug": org.slug},
    }


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("portal_token", path="/")
    return {"message": "Logged out"}


# ─── Profile ──────────────────────────────────────────────────────────────────


@router.get("/me")
async def get_me(current: PortalCustomer = Depends(get_portal_customer)):
    return {
        "id": str(current.id),
        "email": current.email,
        "name": current.name,
        "phone": current.phone,
        "org_id": str(current.organization_id),
        "last_login": current.last_login,
    }


# ─── Helpers ──────────────────────────────────────────────────────────────────


async def _get_customer_record(org_id: uuid.UUID, email: str, db: AsyncSession) -> Optional[Customer]:
    """Find the sales Customer record matching this portal customer's email."""
    res = await db.execute(
        select(Customer).where(
            Customer.organization_id == org_id,
            Customer.email == email,
            Customer.is_deleted == False,
        )
    )
    return res.scalar_one_or_none()


# ─── Invoices ─────────────────────────────────────────────────────────────────


@router.get("/invoices")
async def list_invoices(
    status_filter: Optional[str] = None,
    skip: int = 0,
    limit: int = 20,
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        return {"items": [], "total": 0}

    q = select(Invoice).where(
        Invoice.organization_id == current.organization_id,
        Invoice.customer_id == cust.id,
        Invoice.is_deleted == False,
    )
    if status_filter:
        q = q.where(Invoice.status == status_filter)

    total_res = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_res.scalar() or 0

    q = q.order_by(Invoice.invoice_date.desc()).offset(skip).limit(limit)
    res = await db.execute(q)
    invoices = res.scalars().all()

    return {
        "items": [
            {
                "id": str(inv.id),
                "number": inv.number,
                "invoice_date": inv.invoice_date.isoformat(),
                "due_date": inv.due_date.isoformat(),
                "total_amount": float(inv.total_amount),
                "paid_amount": float(inv.paid_amount),
                "balance_due": float(inv.balance_due),
                "status": inv.status,
                "currency": inv.currency,
            }
            for inv in invoices
        ],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/invoices/{invoice_id}")
async def get_invoice(
    invoice_id: uuid.UUID,
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        raise HTTPException(status_code=404, detail="Invoice not found")

    res = await db.execute(
        select(Invoice).where(
            Invoice.id == invoice_id,
            Invoice.organization_id == current.organization_id,
            Invoice.customer_id == cust.id,
            Invoice.is_deleted == False,
        )
    )
    inv = res.scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    # Load items
    items_res = await db.execute(
        select(InvoiceItem).where(
            InvoiceItem.invoice_id == inv.id,
            InvoiceItem.is_deleted == False,
        )
    )
    items = items_res.scalars().all()

    return {
        "id": str(inv.id),
        "number": inv.number,
        "invoice_date": inv.invoice_date.isoformat(),
        "due_date": inv.due_date.isoformat(),
        "subtotal": float(inv.subtotal),
        "discount_amount": float(inv.discount_amount),
        "tax_amount": float(inv.tax_amount),
        "freight_charges": float(inv.freight_charges),
        "total_amount": float(inv.total_amount),
        "paid_amount": float(inv.paid_amount),
        "balance_due": float(inv.balance_due),
        "status": inv.status,
        "currency": inv.currency,
        "notes": inv.notes,
        "terms": inv.terms,
        "items": [
            {
                "id": str(item.id),
                "description": item.description,
                "quantity": float(item.quantity),
                "unit_price": float(item.unit_price),
                "discount_percent": float(item.discount_percent),
                "tax_percent": float(item.tax_percent),
                "line_total": float(item.line_total),
            }
            for item in items
        ],
    }


# ─── Orders ───────────────────────────────────────────────────────────────────


@router.get("/orders")
async def list_orders(
    skip: int = 0,
    limit: int = 20,
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        return {"items": [], "total": 0}

    q = select(SalesOrder).where(
        SalesOrder.organization_id == current.organization_id,
        SalesOrder.customer_id == cust.id,
        SalesOrder.is_deleted == False,
    )

    total_res = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_res.scalar() or 0

    q = q.order_by(SalesOrder.order_date.desc()).offset(skip).limit(limit)
    res = await db.execute(q)
    orders = res.scalars().all()

    return {
        "items": [
            {
                "id": str(o.id),
                "number": o.number,
                "order_date": o.order_date.isoformat(),
                "status": o.status,
                "total_amount": float(o.total_amount),
                "currency": "PKR",
            }
            for o in orders
        ],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/orders/{order_id}")
async def get_order(
    order_id: uuid.UUID,
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        raise HTTPException(status_code=404, detail="Order not found")

    res = await db.execute(
        select(SalesOrder).where(
            SalesOrder.id == order_id,
            SalesOrder.organization_id == current.organization_id,
            SalesOrder.customer_id == cust.id,
            SalesOrder.is_deleted == False,
        )
    )
    order = res.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "id": str(order.id),
        "number": order.number,
        "order_date": order.order_date.isoformat(),
        "expected_delivery_date": order.expected_delivery_date.isoformat() if order.expected_delivery_date else None,
        "delivery_date": order.delivery_date.isoformat() if order.delivery_date else None,
        "status": order.status,
        "subtotal": float(order.subtotal),
        "discount_amount": float(order.discount_amount),
        "tax_amount": float(order.tax_amount),
        "freight_charges": float(order.freight_charges),
        "total_amount": float(order.total_amount),
        "delivery_notes": order.delivery_notes,
    }


# ─── Payments ─────────────────────────────────────────────────────────────────


@router.get("/payments")
async def list_payments(
    skip: int = 0,
    limit: int = 20,
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.finance.models.payment import Payment

    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        return {"items": [], "total": 0}

    # Payments linked to this customer's invoices
    q = (
        select(Payment)
        .join(Invoice, Payment.invoice_id == Invoice.id)
        .where(
            Invoice.customer_id == cust.id,
            Invoice.organization_id == current.organization_id,
            Payment.is_deleted == False,
        )
    )

    total_res = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_res.scalar() or 0

    q = q.order_by(Payment.payment_date.desc()).offset(skip).limit(limit)
    res = await db.execute(q)
    payments = res.scalars().all()

    return {
        "items": [
            {
                "id": str(p.id),
                "invoice_id": str(p.invoice_id),
                "amount": float(p.amount),
                "payment_date": p.payment_date.isoformat() if p.payment_date else None,
                "method": getattr(p, "payment_method", None),
                "reference": getattr(p, "reference_number", None),
            }
            for p in payments
        ],
        "total": total,
    }


# ─── Dashboard Summary ────────────────────────────────────────────────────────


@router.get("/dashboard")
async def get_dashboard(
    current: PortalCustomer = Depends(get_portal_customer),
    db: AsyncSession = Depends(get_db),
):
    cust = await _get_customer_record(current.organization_id, current.email, db)
    if not cust:
        return {
            "total_invoices": 0,
            "total_billed": 0,
            "total_paid": 0,
            "outstanding": 0,
            "recent_invoices": [],
            "recent_orders": [],
        }

    # Aggregates
    agg_res = await db.execute(
        select(
            func.count(Invoice.id).label("count"),
            func.coalesce(func.sum(Invoice.total_amount), 0).label("billed"),
            func.coalesce(func.sum(Invoice.paid_amount), 0).label("paid"),
            func.coalesce(func.sum(Invoice.balance_due), 0).label("outstanding"),
        ).where(
            Invoice.customer_id == cust.id,
            Invoice.organization_id == current.organization_id,
            Invoice.is_deleted == False,
        )
    )
    row = agg_res.one()

    # Recent invoices (last 5)
    inv_res = await db.execute(
        select(Invoice)
        .where(
            Invoice.customer_id == cust.id,
            Invoice.organization_id == current.organization_id,
            Invoice.is_deleted == False,
        )
        .order_by(Invoice.invoice_date.desc())
        .limit(5)
    )
    recent_invs = inv_res.scalars().all()

    # Recent orders (last 5)
    ord_res = await db.execute(
        select(SalesOrder)
        .where(
            SalesOrder.customer_id == cust.id,
            SalesOrder.organization_id == current.organization_id,
            SalesOrder.is_deleted == False,
        )
        .order_by(SalesOrder.order_date.desc())
        .limit(5)
    )
    recent_ords = ord_res.scalars().all()

    return {
        "total_invoices": row.count,
        "total_billed": float(row.billed),
        "total_paid": float(row.paid),
        "outstanding": float(row.outstanding),
        "recent_invoices": [
            {
                "id": str(inv.id),
                "number": inv.number,
                "invoice_date": inv.invoice_date.isoformat(),
                "due_date": inv.due_date.isoformat(),
                "total_amount": float(inv.total_amount),
                "balance_due": float(inv.balance_due),
                "status": inv.status,
            }
            for inv in recent_invs
        ],
        "recent_orders": [
            {
                "id": str(o.id),
                "number": o.number,
                "order_date": o.order_date.isoformat(),
                "status": o.status,
                "total_amount": float(o.total_amount),
            }
            for o in recent_ords
        ],
    }
