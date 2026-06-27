from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.rice.models.rice import (
    PaddyLot,
    MillingRecord,
    RiceStock,
    RiceOrder,
    PaddyStatus,
    RiceGrade,
    RiceOrderStatus,
)

router = APIRouter(prefix="/rice", tags=["Rice Mill"])


# ── Schemas ──────────────────────────────────────────────────────────────────


class PaddyLotCreate(BaseModel):
    lot_number: str
    variety: str
    source_farm: Optional[str] = None
    quantity_kg: float = 0
    purchase_price_per_kg: float = 0
    purchase_date: Optional[date] = None
    status: PaddyStatus = PaddyStatus.RECEIVED


class MillingRecordCreate(BaseModel):
    lot_id: uuid.UUID
    mill_date: Optional[date] = None
    paddy_qty_kg: float = 0
    rice_yield_kg: float = 0
    bran_qty_kg: float = 0
    husk_qty_kg: float = 0
    broken_pct: float = 0
    moisture_pct: float = 0
    miller_name: Optional[str] = None


class RiceStockCreate(BaseModel):
    variety: str
    grade: RiceGrade = RiceGrade.STANDARD
    quantity_bags: float = 0
    bag_weight_kg: float = 50
    price_per_bag: float = 0
    warehouse_location: Optional[str] = None


class RiceOrderCreate(BaseModel):
    order_number: str
    buyer_name: str
    buyer_phone: Optional[str] = None
    variety: Optional[str] = None
    grade: Optional[RiceGrade] = None
    bags_ordered: float = 0
    bags_delivered: float = 0
    price_per_bag: float = 0
    total_amount: float = 0
    status: RiceOrderStatus = RiceOrderStatus.PENDING
    order_date: Optional[date] = None
    delivery_date: Optional[date] = None


# ── Paddy Lots ────────────────────────────────────────────────────────────────


@router.get("/paddy-lots")
async def list_paddy_lots(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(PaddyLot)
        .where(PaddyLot.organization_id == current_user.organization_id, PaddyLot.is_deleted == False)
        .order_by(PaddyLot.created_at.desc())
    )
    lots = result.scalars().all()
    return [
        {
            "id": str(l.id),
            "lot_number": l.lot_number,
            "variety": l.variety,
            "source_farm": l.source_farm,
            "quantity_kg": l.quantity_kg,
            "purchase_price_per_kg": l.purchase_price_per_kg,
            "purchase_date": str(l.purchase_date) if l.purchase_date else None,
            "status": l.status,
            "created_at": str(l.created_at),
        }
        for l in lots
    ]


@router.post("/paddy-lots", status_code=201)
async def create_paddy_lot(
    body: PaddyLotCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lot = PaddyLot(organization_id=current_user.organization_id, **body.model_dump())
    db.add(lot)
    await db.commit()
    await db.refresh(lot)
    return {"id": str(lot.id), "lot_number": lot.lot_number}


# ── Milling Records ────────────────────────────────────────────────────────────


@router.get("/milling")
async def list_milling_records(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(MillingRecord)
        .where(MillingRecord.organization_id == current_user.organization_id, MillingRecord.is_deleted == False)
        .order_by(MillingRecord.created_at.desc())
    )
    records = result.scalars().all()
    return [
        {
            "id": str(r.id),
            "lot_id": str(r.lot_id),
            "mill_date": str(r.mill_date) if r.mill_date else None,
            "paddy_qty_kg": r.paddy_qty_kg,
            "rice_yield_kg": r.rice_yield_kg,
            "bran_qty_kg": r.bran_qty_kg,
            "husk_qty_kg": r.husk_qty_kg,
            "broken_pct": r.broken_pct,
            "moisture_pct": r.moisture_pct,
            "miller_name": r.miller_name,
        }
        for r in records
    ]


@router.post("/milling", status_code=201)
async def create_milling_record(
    body: MillingRecordCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = MillingRecord(organization_id=current_user.organization_id, **body.model_dump())
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return {"id": str(record.id)}


# ── Rice Stock ─────────────────────────────────────────────────────────────────


@router.get("/stock")
async def list_rice_stock(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(RiceStock)
        .where(RiceStock.organization_id == current_user.organization_id, RiceStock.is_deleted == False)
        .order_by(RiceStock.created_at.desc())
    )
    stocks = result.scalars().all()
    return [
        {
            "id": str(s.id),
            "variety": s.variety,
            "grade": s.grade,
            "quantity_bags": s.quantity_bags,
            "bag_weight_kg": s.bag_weight_kg,
            "price_per_bag": s.price_per_bag,
            "warehouse_location": s.warehouse_location,
        }
        for s in stocks
    ]


@router.post("/stock", status_code=201)
async def create_rice_stock(
    body: RiceStockCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stock = RiceStock(organization_id=current_user.organization_id, **body.model_dump())
    db.add(stock)
    await db.commit()
    await db.refresh(stock)
    return {"id": str(stock.id)}


# ── Rice Orders ────────────────────────────────────────────────────────────────


@router.get("/orders")
async def list_rice_orders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(RiceOrder)
        .where(RiceOrder.organization_id == current_user.organization_id, RiceOrder.is_deleted == False)
        .order_by(RiceOrder.created_at.desc())
    )
    orders = result.scalars().all()
    return [
        {
            "id": str(o.id),
            "order_number": o.order_number,
            "buyer_name": o.buyer_name,
            "buyer_phone": o.buyer_phone,
            "variety": o.variety,
            "grade": o.grade,
            "bags_ordered": o.bags_ordered,
            "bags_delivered": o.bags_delivered,
            "price_per_bag": o.price_per_bag,
            "total_amount": o.total_amount,
            "status": o.status,
            "order_date": str(o.order_date) if o.order_date else None,
            "delivery_date": str(o.delivery_date) if o.delivery_date else None,
        }
        for o in orders
    ]


@router.post("/orders", status_code=201)
async def create_rice_order(
    body: RiceOrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = RiceOrder(organization_id=current_user.organization_id, **body.model_dump())
    db.add(order)
    await db.commit()
    await db.refresh(order)
    return {"id": str(order.id), "order_number": order.order_number}


# ── Dashboard KPIs ─────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def rice_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    total_paddy = await db.execute(
        select(func.coalesce(func.sum(PaddyLot.quantity_kg), 0)).where(
            PaddyLot.organization_id == org_id, PaddyLot.is_deleted == False
        )
    )
    total_paddy_kg = float(total_paddy.scalar() or 0)

    total_bags = await db.execute(
        select(func.coalesce(func.sum(RiceStock.quantity_bags), 0)).where(
            RiceStock.organization_id == org_id, RiceStock.is_deleted == False
        )
    )
    total_rice_bags = float(total_bags.scalar() or 0)

    pending_orders = await db.execute(
        select(func.count())
        .select_from(RiceOrder)
        .where(
            RiceOrder.organization_id == org_id,
            RiceOrder.is_deleted == False,
            RiceOrder.status == RiceOrderStatus.PENDING,
        )
    )
    pending_count = int(pending_orders.scalar() or 0)

    from datetime import date

    this_month = date.today().replace(day=1)
    revenue = await db.execute(
        select(func.coalesce(func.sum(RiceOrder.total_amount), 0)).where(
            RiceOrder.organization_id == org_id,
            RiceOrder.is_deleted == False,
            RiceOrder.order_date >= this_month,
        )
    )
    revenue_this_month = float(revenue.scalar() or 0)

    return {
        "total_paddy_kg": total_paddy_kg,
        "total_rice_bags": total_rice_bags,
        "pending_orders": pending_count,
        "revenue_this_month": revenue_this_month,
    }
