from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.indenting.models.indenting import IndentOrder, IndentItem
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
import uuid
import datetime

router = APIRouter()


class IndentItemIn(BaseModel):
    description: str
    specification: Optional[str] = None
    quantity: float = 0
    unit: Optional[str] = None
    unit_price: float = 0


class IndentOrderIn(BaseModel):
    indent_number: Optional[str] = None
    principal_id: uuid.UUID
    buyer_name: str
    buyer_contact: Optional[str] = None
    buyer_email: Optional[str] = None
    buyer_phone: Optional[str] = None
    order_date: Optional[datetime.date] = None
    expected_shipment: Optional[datetime.date] = None
    currency: str = "USD"
    exchange_rate: float = 1.0
    commission_rate: float = 5.0
    shipping_terms: Optional[str] = None
    port_of_loading: Optional[str] = None
    port_of_discharge: Optional[str] = None
    notes: Optional[str] = None
    items: list[IndentItemIn] = []


@router.get("")
async def list_orders(
    search: str = Query(""),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(IndentOrder).where(
        IndentOrder.organization_id == current_user.organization_id,
        IndentOrder.is_deleted == False,
    )
    if search:
        q = q.where((IndentOrder.indent_number.ilike(f"%{search}%")) | (IndentOrder.buyer_name.ilike(f"%{search}%")))
    if status:
        q = q.where(IndentOrder.status == status)
    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    orders = (
        (await db.execute(q.order_by(IndentOrder.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"items": [await _o(db, o) for o in orders], "total": total, "page": page, "page_size": page_size}


@router.post("", status_code=201)
async def create_order(
    data: IndentOrderIn,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    indent_number = data.indent_number or await _next_number(db, current_user.organization_id)
    order = IndentOrder(
        organization_id=current_user.organization_id,
        indent_number=indent_number,
        principal_id=data.principal_id,
        buyer_name=data.buyer_name,
        buyer_contact=data.buyer_contact,
        buyer_email=data.buyer_email,
        buyer_phone=data.buyer_phone,
        order_date=data.order_date or datetime.date.today(),
        expected_shipment=data.expected_shipment,
        currency=data.currency,
        exchange_rate=Decimal(str(data.exchange_rate)),
        commission_rate=Decimal(str(data.commission_rate)),
        shipping_terms=data.shipping_terms,
        port_of_loading=data.port_of_loading,
        port_of_discharge=data.port_of_discharge,
        notes=data.notes,
    )
    db.add(order)
    await db.flush()
    for item in data.items:
        total = Decimal(str(item.quantity)) * Decimal(str(item.unit_price))
        db.add(
            IndentItem(
                order_id=order.id,
                description=item.description,
                specification=item.specification,
                quantity=Decimal(str(item.quantity)),
                unit=item.unit,
                unit_price=Decimal(str(item.unit_price)),
                total_price=total,
            )
        )
    await db.commit()
    await db.refresh(order)
    return await _o(db, order)


@router.get("/summary")
async def indent_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy import text

    org_id = str(current_user.organization_id)
    rows = await db.execute(
        text("""
        SELECT status, COUNT(*) as cnt FROM indent_orders
        WHERE organization_id = :org AND is_deleted = false
        GROUP BY status
    """),
        {"org": org_id},
    )
    by_status = {r.status: r.cnt for r in rows}

    commission_rows = await db.execute(
        text("""
        SELECT
            SUM(i.total_price * o.commission_rate / 100) as total_commission,
            SUM(CASE WHEN o.commission_status = 'received' THEN i.total_price * o.commission_rate / 100 ELSE 0 END) as received
        FROM indent_items i
        JOIN indent_orders o ON o.id = i.order_id
        WHERE o.organization_id = :org AND o.is_deleted = false
    """),
        {"org": org_id},
    )
    comm = commission_rows.fetchone()

    return {
        "by_status": by_status,
        "total_commission": float(comm.total_commission or 0),
        "commission_received": float(comm.received or 0),
        "commission_pending": float((comm.total_commission or 0) - (comm.received or 0)),
    }


@router.get("/{oid}")
async def get_order(
    oid: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    o = await _get(db, oid, current_user.organization_id)
    return await _o(db, o, with_items=True)


@router.put("/{oid}/status")
async def update_status(
    oid: uuid.UUID,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    o = await _get(db, oid, current_user.organization_id)
    o.status = body.get("status", o.status)
    if body.get("commission_status"):
        o.commission_status = body["commission_status"]
    if body.get("actual_shipment"):
        o.actual_shipment = datetime.date.fromisoformat(body["actual_shipment"])
    await db.commit()
    return {"message": "Updated"}


@router.delete("/{oid}", status_code=204)
async def delete_order(
    oid: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    o = await _get(db, oid, current_user.organization_id)
    o.is_deleted = True
    await db.commit()


async def _get(db, oid, org_id):
    r = await db.execute(
        select(IndentOrder).where(
            IndentOrder.id == oid, IndentOrder.organization_id == org_id, IndentOrder.is_deleted == False
        )
    )
    o = r.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")
    return o


async def _o(db, o: IndentOrder, with_items=False) -> dict:
    items_data = []
    if with_items:
        rows = (await db.execute(select(IndentItem).where(IndentItem.order_id == o.id))).scalars().all()
        items_data = [
            {
                "id": str(i.id),
                "description": i.description,
                "specification": i.specification,
                "quantity": float(i.quantity),
                "unit": i.unit,
                "unit_price": float(i.unit_price),
                "total_price": float(i.total_price),
            }
            for i in rows
        ]

    total_value = sum(
        float(i.total_price) if hasattr(i, "total_price") else 0 for i in (items_data if with_items else [])
    )
    if not with_items:
        row = await db.execute(select(func.sum(IndentItem.total_price)).where(IndentItem.order_id == o.id))
        total_value = float(row.scalar() or 0)

    commission = total_value * float(o.commission_rate) / 100

    return {
        "id": str(o.id),
        "indent_number": o.indent_number,
        "principal_id": str(o.principal_id),
        "buyer_name": o.buyer_name,
        "buyer_contact": o.buyer_contact,
        "buyer_email": o.buyer_email,
        "buyer_phone": o.buyer_phone,
        "order_date": o.order_date.isoformat() if o.order_date else None,
        "expected_shipment": o.expected_shipment.isoformat() if o.expected_shipment else None,
        "actual_shipment": o.actual_shipment.isoformat() if o.actual_shipment else None,
        "status": o.status,
        "currency": o.currency,
        "exchange_rate": float(o.exchange_rate),
        "commission_rate": float(o.commission_rate),
        "commission_status": o.commission_status,
        "shipping_terms": o.shipping_terms,
        "port_of_loading": o.port_of_loading,
        "port_of_discharge": o.port_of_discharge,
        "notes": o.notes,
        "total_value": total_value,
        "commission_amount": commission,
        "items": items_data,
        "created_at": o.created_at.isoformat() if o.created_at else None,
    }


async def _next_number(db, org_id) -> str:
    from sqlalchemy import text

    row = await db.execute(text("SELECT COUNT(*) FROM indent_orders WHERE organization_id = :o"), {"o": str(org_id)})
    n = (row.scalar() or 0) + 1
    return f"IND-{n:05d}"
