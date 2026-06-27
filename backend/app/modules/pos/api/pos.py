from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, date
import uuid
import json

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.pos.models.pos import (
    POSSession,
    POSSale,
    POSSaleItem,
    SessionStatus,
    SaleStatus,
    POSTable,
    POSHold,
    POSCustomer,
    POSCategory,
    POSDiscount,
    POSExpense,
    POSSplitPayment,
)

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
    customer_name: Optional[str] = None
    table_id: Optional[str] = None
    items: List[SaleItemIn]
    discount_amount: float = 0.0
    tax_amount: float = 0.0
    paid_amount: float
    payment_method: str = "cash"
    notes: Optional[str] = None
    loyalty_points_redeemed: int = 0


class TableRequest(BaseModel):
    table_number: str
    capacity: int = 4
    status: str = "available"
    section: Optional[str] = None


class TableUpdateRequest(BaseModel):
    table_number: Optional[str] = None
    capacity: Optional[int] = None
    status: Optional[str] = None
    section: Optional[str] = None


class HoldRequest(BaseModel):
    session_id: str
    customer_name: Optional[str] = None
    table_id: Optional[str] = None
    items: list
    notes: Optional[str] = None
    total: float = 0.0


class CustomerRequest(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None


class CategoryRequest(BaseModel):
    name: str
    icon: Optional[str] = None
    color: str = "#7c3aed"
    sort_order: int = 0


class DiscountRequest(BaseModel):
    name: str
    type: str  # percentage/fixed
    value: float
    min_amount: float = 0.0
    active: bool = True
    valid_from: Optional[date] = None
    valid_until: Optional[date] = None


class ExpenseRequest(BaseModel):
    session_id: str
    description: str
    amount: float
    category: Optional[str] = None


class SplitPaymentRequest(BaseModel):
    payment_method: str
    amount: float
    reference: Optional[str] = None


class PointsAdjustRequest(BaseModel):
    points: int
    reason: Optional[str] = None


# ── Helper: generate sequential number ───────────────────────────────────────


async def _next_session_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(select(func.count(POSSession.id)).where(POSSession.organization_id == org_id))
    count = result.scalar() or 0
    return f"SES-{str(count + 1).zfill(5)}"


async def _next_sale_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(select(func.count(POSSale.id)).where(POSSale.organization_id == org_id))
    count = result.scalar() or 0
    return f"POS-{str(count + 1).zfill(5)}"


async def _next_hold_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(select(func.count(POSHold.id)).where(POSHold.organization_id == org_id))
    count = result.scalar() or 0
    return f"HLD-{str(count + 1).zfill(5)}"


async def _next_customer_number(db: AsyncSession, org_id: uuid.UUID) -> str:
    result = await db.execute(select(func.count(POSCustomer.id)).where(POSCustomer.organization_id == org_id))
    count = result.scalar() or 0
    return f"CUS-{str(count + 1).zfill(5)}"


# ── Sessions ──────────────────────────────────────────────────────────────────


@router.post("/sessions/open")
async def open_session(
    data: OpenSessionRequest,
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

    sales_result = await db.execute(
        select(func.coalesce(func.sum(POSSale.total), 0)).where(
            and_(
                POSSale.session_id == session.id,
                POSSale.status == SaleStatus.COMPLETED,
            )
        )
    )
    total_sales = float(sales_result.scalar() or 0)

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


@router.get("/reports/sessions/{session_id}")
async def get_session_report(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import case

    sess_r = await db.execute(
        select(POSSession).where(
            and_(POSSession.id == session_id, POSSession.organization_id == current_user.organization_id)
        )
    )
    session = sess_r.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    sales_r = await db.execute(
        select(
            func.count(POSSale.id).label("count"),
            func.coalesce(func.sum(POSSale.total), 0).label("total"),
            func.coalesce(func.sum(case((POSSale.payment_method == "cash", POSSale.total), else_=0)), 0).label("cash"),
            func.coalesce(func.sum(case((POSSale.payment_method == "card", POSSale.total), else_=0)), 0).label("card"),
            func.coalesce(func.sum(case((POSSale.payment_method == "easypaisa", POSSale.total), else_=0)), 0).label(
                "easypaisa"
            ),
            func.coalesce(func.sum(case((POSSale.payment_method == "jazzcash", POSSale.total), else_=0)), 0).label(
                "jazzcash"
            ),
            func.coalesce(func.sum(case((POSSale.payment_method == "bank", POSSale.total), else_=0)), 0).label("bank"),
        ).where(and_(POSSale.session_id == session_id, POSSale.status == SaleStatus.COMPLETED))
    )
    sr = sales_r.one()

    exp_r = await db.execute(
        select(func.coalesce(func.sum(POSExpense.amount), 0)).where(POSExpense.session_id == session_id)
    )
    expenses_total = float(exp_r.scalar() or 0)

    sales_list_r = await db.execute(
        select(POSSale)
        .where(and_(POSSale.session_id == session_id, POSSale.status == SaleStatus.COMPLETED))
        .order_by(POSSale.created_at.desc())
    )
    sales_list = sales_list_r.scalars().all()

    exp_list_r = await db.execute(
        select(POSExpense).where(POSExpense.session_id == session_id).order_by(POSExpense.created_at.desc())
    )
    exp_list = exp_list_r.scalars().all()

    return {
        "session": _session_dict(session, current_user),
        "totals": {
            "count": int(sr.count),
            "total": float(sr.total),
            "cash": float(sr.cash),
            "card": float(sr.card),
            "easypaisa": float(sr.easypaisa),
            "jazzcash": float(sr.jazzcash),
            "bank": float(sr.bank),
        },
        "expenses_total": expenses_total,
        "expected_closing_cash": float(session.opening_cash) + float(sr.cash) - expenses_total,
        "sales": [_sale_dict(s, []) for s in sales_list],
        "expenses": [_expense_dict(e) for e in exp_list],
    }


# ── Sales ─────────────────────────────────────────────────────────────────────


@router.post("/sales")
async def create_sale(
    data: CreateSaleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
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

    subtotal = sum(item.qty * item.unit_price * (1 - item.discount_pct / 100) for item in data.items)
    loyalty_discount = data.loyalty_points_redeemed * 0.5  # 1 point = PKR 0.5
    total = max(0.0, subtotal - data.discount_amount + data.tax_amount - loyalty_discount)
    change_amount = max(0.0, data.paid_amount - total)

    # Loyalty points earned (1 point per PKR 10 spent)
    points_earned = int(total / 10)

    sale_number = await _next_sale_number(db, current_user.organization_id)

    sale = POSSale(
        organization_id=current_user.organization_id,
        sale_number=sale_number,
        session_id=session.id,
        customer_id=uuid.UUID(data.customer_id) if data.customer_id else None,
        customer_name=data.customer_name,
        table_id=uuid.UUID(data.table_id) if data.table_id else None,
        subtotal=subtotal,
        discount_amount=data.discount_amount,
        tax_amount=data.tax_amount,
        total=total,
        paid_amount=data.paid_amount,
        change_amount=change_amount,
        payment_method=data.payment_method,
        status=SaleStatus.COMPLETED,
        notes=data.notes,
        loyalty_points_earned=points_earned,
        loyalty_points_redeemed=data.loyalty_points_redeemed,
    )
    db.add(sale)
    await db.flush()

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

    # Update customer loyalty
    if data.customer_id:
        cust_r = await db.execute(
            select(POSCustomer).where(
                and_(
                    POSCustomer.id == uuid.UUID(data.customer_id),
                    POSCustomer.organization_id == current_user.organization_id,
                )
            )
        )
        cust = cust_r.scalar_one_or_none()
        if cust:
            cust.points = cust.points + points_earned - data.loyalty_points_redeemed
            cust.total_spent = cust.total_spent + total
            cust.visits = cust.visits + 1
            # Update tier
            if cust.total_spent >= 50000:
                cust.tier = "platinum"
            elif cust.total_spent >= 20000:
                cust.tier = "gold"
            elif cust.total_spent >= 5000:
                cust.tier = "silver"

    await db.flush()
    await db.refresh(sale)

    result_dict = _sale_dict(sale, sale_items)
    result_dict["loyalty_points_earned"] = points_earned
    return result_dict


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
        select(POSSale).where(and_(*filters)).order_by(POSSale.created_at.desc()).limit(limit).offset(offset)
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

    items_result = await db.execute(select(POSSaleItem).where(POSSaleItem.sale_id == sale.id))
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


@router.post("/sales/{sale_id}/split-payments")
async def add_split_payment(
    sale_id: uuid.UUID,
    data: SplitPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sale_r = await db.execute(
        select(POSSale).where(and_(POSSale.id == sale_id, POSSale.organization_id == current_user.organization_id))
    )
    sale = sale_r.scalar_one_or_none()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found.")
    sp = POSSplitPayment(
        organization_id=current_user.organization_id,
        sale_id=sale_id,
        payment_method=data.payment_method,
        amount=data.amount,
        reference=data.reference,
    )
    db.add(sp)
    await db.flush()
    return {"id": str(sp.id), "sale_id": str(sale_id), "payment_method": sp.payment_method, "amount": sp.amount}


# ── Tables ────────────────────────────────────────────────────────────────────


@router.get("/tables")
async def list_tables(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSTable).where(POSTable.organization_id == current_user.organization_id).order_by(POSTable.table_number)
    )
    tables = r.scalars().all()
    return [_table_dict(t) for t in tables]


@router.post("/tables")
async def create_table(
    data: TableRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    t = POSTable(
        organization_id=current_user.organization_id,
        table_number=data.table_number,
        capacity=data.capacity,
        status=data.status,
        section=data.section,
    )
    db.add(t)
    await db.flush()
    await db.refresh(t)
    return _table_dict(t)


@router.put("/tables/{table_id}")
async def update_table(
    table_id: uuid.UUID,
    data: TableUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSTable).where(and_(POSTable.id == table_id, POSTable.organization_id == current_user.organization_id))
    )
    t = r.scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Table not found.")
    if data.table_number is not None:
        t.table_number = data.table_number
    if data.capacity is not None:
        t.capacity = data.capacity
    if data.status is not None:
        t.status = data.status
    if data.section is not None:
        t.section = data.section
    await db.flush()
    return _table_dict(t)


@router.put("/tables/{table_id}/assign")
async def assign_table(
    table_id: uuid.UUID,
    sale_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSTable).where(and_(POSTable.id == table_id, POSTable.organization_id == current_user.organization_id))
    )
    t = r.scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Table not found.")
    t.current_sale_id = uuid.UUID(sale_id)
    t.status = "occupied"
    await db.flush()
    return _table_dict(t)


@router.put("/tables/{table_id}/release")
async def release_table(
    table_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSTable).where(and_(POSTable.id == table_id, POSTable.organization_id == current_user.organization_id))
    )
    t = r.scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Table not found.")
    t.current_sale_id = None
    t.status = "available"
    await db.flush()
    return _table_dict(t)


# ── Holds ─────────────────────────────────────────────────────────────────────


@router.get("/holds")
async def list_holds(
    session_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = [POSHold.organization_id == current_user.organization_id]
    if session_id:
        filters.append(POSHold.session_id == uuid.UUID(session_id))
    r = await db.execute(select(POSHold).where(and_(*filters)).order_by(POSHold.created_at.desc()))
    holds = r.scalars().all()
    return [_hold_dict(h) for h in holds]


@router.post("/holds")
async def create_hold(
    data: HoldRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    hold_number = await _next_hold_number(db, current_user.organization_id)
    h = POSHold(
        organization_id=current_user.organization_id,
        hold_number=hold_number,
        session_id=uuid.UUID(data.session_id),
        customer_name=data.customer_name,
        table_id=uuid.UUID(data.table_id) if data.table_id else None,
        items=json.dumps(data.items),
        notes=data.notes,
        total=data.total,
    )
    db.add(h)
    await db.flush()
    await db.refresh(h)
    return _hold_dict(h)


@router.get("/holds/{hold_id}")
async def get_hold(
    hold_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSHold).where(and_(POSHold.id == hold_id, POSHold.organization_id == current_user.organization_id))
    )
    h = r.scalar_one_or_none()
    if not h:
        raise HTTPException(status_code=404, detail="Hold not found.")
    return _hold_dict(h)


@router.delete("/holds/{hold_id}")
async def delete_hold(
    hold_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSHold).where(and_(POSHold.id == hold_id, POSHold.organization_id == current_user.organization_id))
    )
    h = r.scalar_one_or_none()
    if not h:
        raise HTTPException(status_code=404, detail="Hold not found.")
    await db.delete(h)
    await db.flush()
    return {"success": True}


# ── Customers ─────────────────────────────────────────────────────────────────


@router.get("/customers")
async def list_customers(
    search: Optional[str] = None,
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = [POSCustomer.organization_id == current_user.organization_id]
    if search:
        like = f"%{search}%"
        filters.append(or_(POSCustomer.name.ilike(like), POSCustomer.phone.ilike(like)))
    r = await db.execute(
        select(POSCustomer).where(and_(*filters)).order_by(POSCustomer.name).limit(limit).offset(offset)
    )
    customers = r.scalars().all()
    return [_customer_dict(c) for c in customers]


@router.get("/customers/top")
async def top_customers(
    limit: int = Query(10, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCustomer)
        .where(POSCustomer.organization_id == current_user.organization_id)
        .order_by(POSCustomer.total_spent.desc())
        .limit(limit)
    )
    customers = r.scalars().all()
    return [_customer_dict(c) for c in customers]


@router.post("/customers")
async def create_customer(
    data: CustomerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    customer_number = await _next_customer_number(db, current_user.organization_id)
    c = POSCustomer(
        organization_id=current_user.organization_id,
        customer_number=customer_number,
        name=data.name,
        phone=data.phone,
        email=data.email,
    )
    db.add(c)
    await db.flush()
    await db.refresh(c)
    return _customer_dict(c)


@router.put("/customers/{customer_id}")
async def update_customer(
    customer_id: uuid.UUID,
    data: CustomerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCustomer).where(
            and_(POSCustomer.id == customer_id, POSCustomer.organization_id == current_user.organization_id)
        )
    )
    c = r.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found.")
    c.name = data.name
    c.phone = data.phone
    c.email = data.email
    await db.flush()
    return _customer_dict(c)


@router.get("/customers/{customer_id}/history")
async def customer_history(
    customer_id: uuid.UUID,
    limit: int = Query(20, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cust_r = await db.execute(
        select(POSCustomer).where(
            and_(POSCustomer.id == customer_id, POSCustomer.organization_id == current_user.organization_id)
        )
    )
    c = cust_r.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found.")

    sales_r = await db.execute(
        select(POSSale)
        .where(and_(POSSale.customer_id == customer_id, POSSale.organization_id == current_user.organization_id))
        .order_by(POSSale.created_at.desc())
        .limit(limit)
    )
    sales = sales_r.scalars().all()
    return {
        "customer": _customer_dict(c),
        "purchases": [_sale_dict(s, []) for s in sales],
    }


@router.post("/customers/{customer_id}/add-points")
async def add_points(
    customer_id: uuid.UUID,
    data: PointsAdjustRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCustomer).where(
            and_(POSCustomer.id == customer_id, POSCustomer.organization_id == current_user.organization_id)
        )
    )
    c = r.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found.")
    c.points = max(0, c.points + data.points)
    await db.flush()
    return _customer_dict(c)


# ── Categories ────────────────────────────────────────────────────────────────


@router.get("/categories")
async def list_categories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCategory)
        .where(POSCategory.organization_id == current_user.organization_id)
        .order_by(POSCategory.sort_order)
    )
    cats = r.scalars().all()
    return [_category_dict(c) for c in cats]


@router.post("/categories")
async def create_category(
    data: CategoryRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = POSCategory(
        organization_id=current_user.organization_id,
        name=data.name,
        icon=data.icon,
        color=data.color,
        sort_order=data.sort_order,
    )
    db.add(c)
    await db.flush()
    await db.refresh(c)
    return _category_dict(c)


@router.put("/categories/{cat_id}")
async def update_category(
    cat_id: uuid.UUID,
    data: CategoryRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCategory).where(
            and_(POSCategory.id == cat_id, POSCategory.organization_id == current_user.organization_id)
        )
    )
    c = r.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Category not found.")
    c.name = data.name
    c.icon = data.icon
    c.color = data.color
    c.sort_order = data.sort_order
    await db.flush()
    return _category_dict(c)


@router.delete("/categories/{cat_id}")
async def delete_category(
    cat_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSCategory).where(
            and_(POSCategory.id == cat_id, POSCategory.organization_id == current_user.organization_id)
        )
    )
    c = r.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Category not found.")
    await db.delete(c)
    await db.flush()
    return {"success": True}


# ── Discounts ─────────────────────────────────────────────────────────────────


@router.get("/discounts")
async def list_discounts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSDiscount)
        .where(POSDiscount.organization_id == current_user.organization_id)
        .order_by(POSDiscount.name)
    )
    discounts = r.scalars().all()
    return [_discount_dict(d) for d in discounts]


@router.post("/discounts")
async def create_discount(
    data: DiscountRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    d = POSDiscount(
        organization_id=current_user.organization_id,
        name=data.name,
        type=data.type,
        value=data.value,
        min_amount=data.min_amount,
        active=data.active,
        valid_from=data.valid_from,
        valid_until=data.valid_until,
    )
    db.add(d)
    await db.flush()
    await db.refresh(d)
    return _discount_dict(d)


@router.put("/discounts/{discount_id}")
async def update_discount(
    discount_id: uuid.UUID,
    data: DiscountRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(POSDiscount).where(
            and_(POSDiscount.id == discount_id, POSDiscount.organization_id == current_user.organization_id)
        )
    )
    d = r.scalar_one_or_none()
    if not d:
        raise HTTPException(status_code=404, detail="Discount not found.")
    d.name = data.name
    d.type = data.type
    d.value = data.value
    d.min_amount = data.min_amount
    d.active = data.active
    d.valid_from = data.valid_from
    d.valid_until = data.valid_until
    await db.flush()
    return _discount_dict(d)


# ── Expenses ──────────────────────────────────────────────────────────────────


@router.get("/expenses")
async def list_expenses(
    session_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = [POSExpense.organization_id == current_user.organization_id]
    if session_id:
        filters.append(POSExpense.session_id == uuid.UUID(session_id))
    r = await db.execute(select(POSExpense).where(and_(*filters)).order_by(POSExpense.created_at.desc()))
    expenses = r.scalars().all()
    return [_expense_dict(e) for e in expenses]


@router.post("/expenses")
async def create_expense(
    data: ExpenseRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    e = POSExpense(
        organization_id=current_user.organization_id,
        session_id=uuid.UUID(data.session_id),
        description=data.description,
        amount=data.amount,
        category=data.category,
    )
    db.add(e)
    await db.flush()
    await db.refresh(e)
    return _expense_dict(e)


# ── Reports ───────────────────────────────────────────────────────────────────


@router.get("/reports/daily")
async def daily_report(
    report_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import cast, Date, case, extract

    d = report_date or date.today()

    sales_r = await db.execute(
        select(
            func.count(POSSale.id).label("count"),
            func.coalesce(func.sum(POSSale.total), 0).label("total"),
            func.coalesce(func.sum(case((POSSale.payment_method == "cash", POSSale.total), else_=0)), 0).label("cash"),
            func.coalesce(func.sum(case((POSSale.payment_method == "card", POSSale.total), else_=0)), 0).label("card"),
            func.coalesce(func.sum(case((POSSale.payment_method == "easypaisa", POSSale.total), else_=0)), 0).label(
                "easypaisa"
            ),
            func.coalesce(func.sum(case((POSSale.payment_method == "jazzcash", POSSale.total), else_=0)), 0).label(
                "jazzcash"
            ),
            func.coalesce(func.sum(case((POSSale.payment_method == "bank", POSSale.total), else_=0)), 0).label("bank"),
        ).where(
            and_(
                POSSale.organization_id == current_user.organization_id,
                POSSale.status == SaleStatus.COMPLETED,
                cast(POSSale.created_at, Date) == d,
            )
        )
    )
    sr = sales_r.one()

    # Hourly breakdown
    hourly_r = await db.execute(
        select(
            extract("hour", POSSale.created_at).label("hour"),
            func.count(POSSale.id).label("count"),
            func.coalesce(func.sum(POSSale.total), 0).label("total"),
        )
        .where(
            and_(
                POSSale.organization_id == current_user.organization_id,
                POSSale.status == SaleStatus.COMPLETED,
                cast(POSSale.created_at, Date) == d,
            )
        )
        .group_by(extract("hour", POSSale.created_at))
        .order_by(extract("hour", POSSale.created_at))
    )
    hourly = [{"hour": int(r.hour), "count": int(r.count), "total": float(r.total)} for r in hourly_r.all()]

    # Top products
    top_products_r = await db.execute(
        select(
            POSSaleItem.product_name,
            func.sum(POSSaleItem.qty).label("qty"),
            func.sum(POSSaleItem.line_total).label("revenue"),
        )
        .join(POSSale, POSSaleItem.sale_id == POSSale.id)
        .where(
            and_(
                POSSale.organization_id == current_user.organization_id,
                POSSale.status == SaleStatus.COMPLETED,
                cast(POSSale.created_at, Date) == d,
            )
        )
        .group_by(POSSaleItem.product_name)
        .order_by(func.sum(POSSaleItem.line_total).desc())
        .limit(10)
    )
    top_products = [
        {"product_name": r.product_name, "qty": float(r.qty), "revenue": float(r.revenue)} for r in top_products_r.all()
    ]

    # Expenses
    exp_r = await db.execute(
        select(func.coalesce(func.sum(POSExpense.amount), 0)).where(
            and_(
                POSExpense.organization_id == current_user.organization_id,
                cast(POSExpense.created_at, Date) == d,
            )
        )
    )
    expenses_total = float(exp_r.scalar() or 0)

    return {
        "date": str(d),
        "summary": {
            "count": int(sr.count),
            "total": float(sr.total),
            "cash": float(sr.cash),
            "card": float(sr.card),
            "easypaisa": float(sr.easypaisa),
            "jazzcash": float(sr.jazzcash),
            "bank": float(sr.bank),
        },
        "hourly": hourly,
        "top_products": top_products,
        "expenses_total": expenses_total,
        "net_cash": float(sr.cash) - expenses_total,
    }


@router.get("/reports/products")
async def product_report(
    start: Optional[date] = None,
    end: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import cast, Date

    filters = [POSSale.organization_id == current_user.organization_id, POSSale.status == SaleStatus.COMPLETED]
    if start:
        filters.append(cast(POSSale.created_at, Date) >= start)
    if end:
        filters.append(cast(POSSale.created_at, Date) <= end)

    r = await db.execute(
        select(
            POSSaleItem.product_name,
            func.sum(POSSaleItem.qty).label("qty"),
            func.sum(POSSaleItem.line_total).label("revenue"),
            func.count(POSSale.id).label("transactions"),
        )
        .join(POSSale, POSSaleItem.sale_id == POSSale.id)
        .where(and_(*filters))
        .group_by(POSSaleItem.product_name)
        .order_by(func.sum(POSSaleItem.line_total).desc())
        .limit(50)
    )
    rows = r.all()
    return [
        {
            "rank": i + 1,
            "product_name": row.product_name,
            "qty": float(row.qty),
            "revenue": float(row.revenue),
            "transactions": int(row.transactions),
        }
        for i, row in enumerate(rows)
    ]


@router.get("/reports/customers")
async def customer_report(
    start: Optional[date] = None,
    end: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import cast, Date

    filters = [
        POSSale.organization_id == current_user.organization_id,
        POSSale.status == SaleStatus.COMPLETED,
        POSSale.customer_id is not None,
    ]
    if start:
        filters.append(cast(POSSale.created_at, Date) >= start)
    if end:
        filters.append(cast(POSSale.created_at, Date) <= end)

    r = await db.execute(
        select(
            POSSale.customer_name,
            POSSale.customer_id,
            func.count(POSSale.id).label("visits"),
            func.sum(POSSale.total).label("spent"),
        )
        .where(and_(*filters))
        .group_by(POSSale.customer_name, POSSale.customer_id)
        .order_by(func.sum(POSSale.total).desc())
        .limit(50)
    )
    rows = r.all()
    return [
        {
            "customer_name": row.customer_name,
            "customer_id": str(row.customer_id),
            "visits": int(row.visits),
            "spent": float(row.spent),
        }
        for row in rows
    ]


# ── Summary ───────────────────────────────────────────────────────────────────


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
            func.coalesce(func.sum(case((POSSale.payment_method == "easypaisa", POSSale.total), else_=0)), 0).label(
                "easypaisa"
            ),
            func.coalesce(func.sum(case((POSSale.payment_method == "jazzcash", POSSale.total), else_=0)), 0).label(
                "jazzcash"
            ),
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

    # Open session
    sess_r = await db.execute(
        select(POSSession).where(
            and_(POSSession.organization_id == current_user.organization_id, POSSession.status == SessionStatus.OPEN)
        )
    )
    open_session = sess_r.scalar_one_or_none()

    # Tables
    tables_r = await db.execute(
        select(
            func.count(POSTable.id).label("total"),
            func.sum(case((POSTable.status == "occupied", 1), else_=0)).label("occupied"),
            func.sum(case((POSTable.status == "available", 1), else_=0)).label("available"),
        ).where(POSTable.organization_id == current_user.organization_id)
    )
    tr = tables_r.one()

    # Loyalty customers count
    cust_r = await db.execute(
        select(func.count(POSCustomer.id)).where(POSCustomer.organization_id == current_user.organization_id)
    )
    loyalty_customers = int(cust_r.scalar() or 0)

    # Top product today
    top_r = await db.execute(
        select(POSSaleItem.product_name, func.sum(POSSaleItem.line_total).label("rev"))
        .join(POSSale, POSSaleItem.sale_id == POSSale.id)
        .where(
            and_(
                POSSale.organization_id == current_user.organization_id,
                POSSale.status == SaleStatus.COMPLETED,
                cast(POSSale.created_at, Date) == today,
            )
        )
        .group_by(POSSaleItem.product_name)
        .order_by(func.sum(POSSaleItem.line_total).desc())
        .limit(1)
    )
    top_row = top_r.first()

    return {
        "date": str(today),
        "today_sales": float(row.total_sales),
        "today_transactions": int(row.num_transactions),
        "today_cash": float(row.cash),
        "today_card": float(row.card),
        "today_easypaisa": float(row.easypaisa),
        "today_jazzcash": float(row.jazzcash),
        "today_bank": float(row.bank),
        "open_session": _session_dict(open_session, current_user) if open_session else None,
        "tables_occupied": int(tr.occupied or 0),
        "tables_available": int(tr.available or 0),
        "loyalty_customers": loyalty_customers,
        "top_product_today": top_row.product_name if top_row else None,
        # Legacy keys
        "num_transactions": int(row.num_transactions),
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
        "customer_name": s.customer_name,
        "table_id": str(s.table_id) if s.table_id else None,
        "subtotal": float(s.subtotal),
        "discount_amount": float(s.discount_amount),
        "tax_amount": float(s.tax_amount),
        "total": float(s.total),
        "paid_amount": float(s.paid_amount),
        "change_amount": float(s.change_amount),
        "payment_method": s.payment_method,
        "status": s.status,
        "notes": s.notes,
        "loyalty_points_earned": s.loyalty_points_earned,
        "loyalty_points_redeemed": s.loyalty_points_redeemed,
        "receipt_printed": s.receipt_printed,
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


def _table_dict(t: POSTable) -> dict:
    return {
        "id": str(t.id),
        "table_number": t.table_number,
        "capacity": t.capacity,
        "status": t.status,
        "current_sale_id": str(t.current_sale_id) if t.current_sale_id else None,
        "section": t.section,
        "created_at": str(t.created_at),
    }


def _hold_dict(h: POSHold) -> dict:
    items = []
    try:
        items = json.loads(h.items) if h.items else []
    except Exception as e:
        import logging

        logging.getLogger(__name__).warning("POSHold %s: invalid items JSON: %s", h.id, e)
    return {
        "id": str(h.id),
        "hold_number": h.hold_number,
        "session_id": str(h.session_id),
        "customer_name": h.customer_name,
        "table_id": str(h.table_id) if h.table_id else None,
        "items": items,
        "notes": h.notes,
        "total": float(h.total),
        "created_at": str(h.created_at),
    }


def _customer_dict(c: POSCustomer) -> dict:
    return {
        "id": str(c.id),
        "customer_number": c.customer_number,
        "name": c.name,
        "phone": c.phone,
        "email": c.email,
        "points": c.points,
        "total_spent": float(c.total_spent),
        "visits": c.visits,
        "tier": c.tier,
        "created_at": str(c.created_at),
    }


def _category_dict(c: POSCategory) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "icon": c.icon,
        "color": c.color,
        "sort_order": c.sort_order,
    }


def _discount_dict(d: POSDiscount) -> dict:
    return {
        "id": str(d.id),
        "name": d.name,
        "type": d.type,
        "value": float(d.value),
        "min_amount": float(d.min_amount),
        "active": d.active,
        "valid_from": str(d.valid_from) if d.valid_from else None,
        "valid_until": str(d.valid_until) if d.valid_until else None,
    }


def _expense_dict(e: POSExpense) -> dict:
    return {
        "id": str(e.id),
        "session_id": str(e.session_id),
        "description": e.description,
        "amount": float(e.amount),
        "category": e.category,
        "created_at": str(e.created_at),
    }
