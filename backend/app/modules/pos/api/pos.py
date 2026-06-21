from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.pos.models.pos import POSSession, POSSale, POSSaleItem, SessionStatus, SaleStatus

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────

class OpenSessionRequest(BaseModel):
    opening_cash: float = 0.0
    notes: Optional[str] = None


class CloseSessionRequest(BaseModel):
    closing_cash: float = 0.0
    notes: Optional[str] = None


class SaleItemIn(BaseModel):
    product_id: str
    product_name: str
    product_sku: Optional[str] = None
    qty: float
    unit_price: float
    discount_pct: float = 0.0


class CreateSaleRequest(BaseModel):
    session_id: str
    customer_id: Optional[str] = None
    items: List[SaleItemIn]
    discount_amount: float = 0.0
    tax_amount: float = 0.0
    paid_amount: float
    payment_method: str = "cash"
    notes: Optional[str] = None


# ── Helper: generate sequential number ───────────────────────────────────────

async def _next_session_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(
        select(func.count(POSSession.id)).where(POSSession.organization_id == org_id)
    )
    count = result.scalar() or 0
    return f"SES-{str(count + 1).zfill(5)}"


async def _next_sale_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(
        select(func.count(POSSale.id)).where(POSSale.organization_id == org_id)
    )
    count = result.scalar() or 0
    return f"POS-{str(count + 1).zfill(5)}"


# ── Sessions ──────────────────────────────────────────────────────────────────

@router.post("/sessions/open")
async def open_session(
    data: OpenSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check no open session
    result = await db.execute(
        select(POSSession).where(
            and_(
                POSSession.organization_id == current_user.organization_id,
                POSSession.status == SessionStatus.OPEN,
            )
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="A session is already open. Close it first.")

    session_number = await _next_session_number(db, current_user.organization_id)
    session = POSSession(
        organization_id=current_user.organization_id,
        session_number=session_number,
        cashier_id=current_user.id,
        opened_at=datetime.now(timezone.utc),
        opening_cash=data.opening_cash,
        total_sales=0.0,
        status=SessionStatus.OPEN,
        notes=data.notes,
    )
    db.add(session)
    await db.flush()
    await db.refresh(session)
    return _session_dict(session, current_user)


@router.post("/sessions/close")
async def close_session(
    data: CloseSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(POSSession).where(
            and_(
                POSSession.organization_id == current_user.organization_id,
                POSSession.status == SessionStatus.OPEN,
            )
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="No open session found.")

    # Compute total sales
    sales_result = await db.execute(
        select(func.coalesce(func.sum(POSSale.total), 0)).where(
            and_(
                POSSale.session_id == session.id,
                POSSale.status == SaleStatus.COMPLETED,
            )
        )
    )
    total_sales = float(sales_result.scalar() or 0)

    # Count transactions
    count_result = await db.execute(
        select(func.count(POSSale.id)).where(
            and_(
                POSSale.session_id == session.id,
                POSSale.status == SaleStatus.COMPLETED,
            )
        )
    )
    num_transactions = int(count_result.scalar() or 0)

    session.status = SessionStatus.CLOSED
    session.closed_at = datetime.now(timezone.utc)
    session.closing_cash = data.closing_cash
    session.total_sales = total_sales
    if data.notes:
        session.notes = data.notes

    await db.flush()
    d = _session_dict(session, current_user)
    d["num_transactions"] = num_transactions
    return d


@router.get("/sessions/current")
async def get_current_session(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(POSSession).where(
            and_(
                POSSession.organization_id == current_user.organization_id,
                POSSession.status == SessionStatus.OPEN,
            )
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        return None
    return _session_dict(session, current_user)


@router.get("/sessions")
async def list_sessions(
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(POSSession)
        .where(POSSession.organization_id == current_user.organization_id)
        .order_by(POSSession.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    sessions = result.scalars().all()
    return [_session_dict(s, current_user) for s in sessions]


# ── Sales ─────────────────────────────────────────────────────────────────────

@router.post("/sales")
async def create_sale(
    data: CreateSaleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Validate session
    session_result = await db.execute(
        select(POSSession).where(
            and_(
                POSSession.id == uuid.UUID(data.session_id),
                POSSession.organization_id == current_user.organization_id,
                POSSession.status == SessionStatus.OPEN,
            )
        )
    )
    session = session_result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=400, detail="Session not found or not open.")

    if not data.items:
        raise HTTPException(status_code=400, detail="Sale must have at least one item.")

    # Calculate totals
    subtotal = sum(
        item.qty * item.unit_price * (1 - item.discount_pct / 100)
        for item in data.items
    )
    total = subtotal - data.discount_amount + data.tax_amount
    change_amount = max(0.0, data.paid_amount - total)

    sale_number = await _next_sale_number(db, current_user.organization_id)

    sale = POSSale(
        organization_id=current_user.organization_id,
        sale_number=sale_number,
        session_id=session.id,
        customer_id=uuid.UUID(data.customer_id) if data.customer_id else None,
        subtotal=subtotal,
        discount_amount=data.discount_amount,
        tax_amount=data.tax_amount,
        total=total,
        paid_amount=data.paid_amount,
        change_amount=change_amount,
        payment_method=data.payment_method,
        status=SaleStatus.COMPLETED,
        notes=data.notes,
    )
    db.add(sale)
    await db.flush()

    # Create items
    sale_items = []
    for item in data.items:
        line_total = item.qty * item.unit_price * (1 - item.discount_pct / 100)
        si = POSSaleItem(
            sale_id=sale.id,
            product_id=uuid.UUID(item.product_id),
            product_name=item.product_name,
            product_sku=item.product_sku,
            qty=item.qty,
            unit_price=item.unit_price,
            discount_pct=item.discount_pct,
            line_total=line_total,
            org_id=current_user.organization_id,
        )
        db.add(si)
        sale_items.append(si)

    await db.flush()
    await db.refresh(sale)

    return _sale_dict(sale, sale_items)


@router.get("/sales")
async def list_sales(
    session_id: Optional[str] = None,
    sale_date: Optional[date] = None,
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = [POSSale.organization_id == current_user.organization_id]
    if session_id:
        filters.append(POSSale.session_id == uuid.UUID(session_id))
    if sale_date:
        from sqlalchemy import cast, Date
        filters.append(cast(POSSale.created_at, Date) == sale_date)

    result = await db.execute(
        select(POSSale)
        .where(and_(*filters))
        .order_by(POSSale.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    sales = result.scalars().all()
    return [_sale_dict(s, []) for s in sales]


@router.get("/sales/{sale_id}")
async def get_sale(
    sale_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(POSSale).where(
            and_(
                POSSale.id == sale_id,
                POSSale.organization_id == current_user.organization_id,
            )
        )
    )
    sale = result.scalar_one_or_none()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found.")

    items_result = await db.execute(
        select(POSSaleItem).where(POSSaleItem.sale_id == sale.id)
    )
    items = items_result.scalars().all()
    return _sale_dict(sale, items)


@router.post("/sales/{sale_id}/refund")
async def refund_sale(
    sale_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(POSSale).where(
            and_(
                POSSale.id == sale_id,
                POSSale.organization_id == current_user.organization_id,
            )
        )
    )
    sale = result.scalar_one_or_none()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found.")
    if sale.status == SaleStatus.REFUNDED:
        raise HTTPException(status_code=400, detail="Sale already refunded.")

    sale.status = SaleStatus.REFUNDED
    await db.flush()
    return {"success": True, "sale_number": sale.sale_number, "status": "refunded"}


@router.get("/summary")
async def get_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import cast, Date, case
    today = date.today()

    result = await db.execute(
        select(
            func.count(POSSale.id).label("num_transactions"),
            func.coalesce(func.sum(POSSale.total), 0).label("total_sales"),
            func.coalesce(func.sum(case((POSSale.payment_method == "cash", POSSale.total), else_=0)), 0).label("cash"),
            func.coalesce(func.sum(case((POSSale.payment_method == "card", POSSale.total), else_=0)), 0).label("card"),
            func.coalesce(func.sum(case((POSSale.payment_method == "easypaisa", POSSale.total), else_=0)), 0).label("easypaisa"),
            func.coalesce(func.sum(case((POSSale.payment_method == "jazzcash", POSSale.total), else_=0)), 0).label("jazzcash"),
            func.coalesce(func.sum(case((POSSale.payment_method == "bank", POSSale.total), else_=0)), 0).label("bank"),
        ).where(
            and_(
                POSSale.organization_id == current_user.organization_id,
                POSSale.status == SaleStatus.COMPLETED,
                cast(POSSale.created_at, Date) == today,
            )
        )
    )
    row = result.one()
    return {
        "date": str(today),
        "num_transactions": row.num_transactions,
        "total_sales": float(row.total_sales),
        "by_payment_method": {
            "cash": float(row.cash),
            "card": float(row.card),
            "easypaisa": float(row.easypaisa),
            "jazzcash": float(row.jazzcash),
            "bank": float(row.bank),
        },
    }


# ── Serializers ───────────────────────────────────────────────────────────────

def _session_dict(s: POSSession, user: User) -> dict:
    return {
        "id": str(s.id),
        "session_number": s.session_number,
        "cashier_id": str(s.cashier_id),
        "cashier_name": f"{user.first_name} {user.last_name}" if s.cashier_id == user.id else None,
        "opened_at": str(s.opened_at) if s.opened_at else None,
        "closed_at": str(s.closed_at) if s.closed_at else None,
        "opening_cash": float(s.opening_cash),
        "closing_cash": float(s.closing_cash) if s.closing_cash is not None else None,
        "total_sales": float(s.total_sales),
        "status": s.status,
        "notes": s.notes,
        "created_at": str(s.created_at),
    }


def _sale_dict(s: POSSale, items: list) -> dict:
    return {
        "id": str(s.id),
        "sale_number": s.sale_number,
        "session_id": str(s.session_id),
        "customer_id": str(s.customer_id) if s.customer_id else None,
        "subtotal": float(s.subtotal),
        "discount_amount": float(s.discount_amount),
        "tax_amount": float(s.tax_amount),
        "total": float(s.total),
        "paid_amount": float(s.paid_amount),
        "change_amount": float(s.change_amount),
        "payment_method": s.payment_method,
        "status": s.status,
        "notes": s.notes,
        "created_at": str(s.created_at),
        "items": [
            {
                "id": str(i.id),
                "product_id": str(i.product_id),
                "product_name": i.product_name,
                "product_sku": i.product_sku,
                "qty": float(i.qty),
                "unit_price": float(i.unit_price),
                "discount_pct": float(i.discount_pct),
                "line_total": float(i.line_total),
            }
            for i in items
        ],
    }
