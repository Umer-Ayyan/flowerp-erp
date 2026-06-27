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
from app.modules.trading.models.trading import (
    TradingDeal,
    DealPayment,
    CommodityPrice,
    DealType,
    DealStatus,
    PaymentType,
)

router = APIRouter(prefix="/trading", tags=["Trading / Import-Export"])


# ── Schemas ──────────────────────────────────────────────────────────────────


class TradingDealCreate(BaseModel):
    deal_number: str
    deal_type: DealType = DealType.LOCAL
    commodity: str
    quantity: float = 0
    unit: str = "MT"
    buying_price: float = 0
    selling_price: float = 0
    margin: float = 0
    supplier_name: Optional[str] = None
    buyer_name: Optional[str] = None
    origin_country: Optional[str] = None
    destination_country: Optional[str] = None
    status: DealStatus = DealStatus.NEGOTIATING
    deal_date: Optional[date] = None
    delivery_date: Optional[date] = None
    lc_number: Optional[str] = None
    notes: Optional[str] = None


class DealPaymentCreate(BaseModel):
    deal_id: uuid.UUID
    payment_date: Optional[date] = None
    amount: float = 0
    payment_type: PaymentType = PaymentType.PARTIAL
    bank_reference: Optional[str] = None
    notes: Optional[str] = None


class CommodityPriceCreate(BaseModel):
    commodity: str
    unit: str = "MT"
    buy_price: float = 0
    sell_price: float = 0
    market: Optional[str] = None
    date: Optional[date] = None
    notes: Optional[str] = None


# ── Deals ─────────────────────────────────────────────────────────────────────


@router.get("/deals")
async def list_deals(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(TradingDeal)
        .where(TradingDeal.organization_id == current_user.organization_id, TradingDeal.is_deleted == False)
        .order_by(TradingDeal.created_at.desc())
    )
    deals = result.scalars().all()
    return [
        {
            "id": str(d.id),
            "deal_number": d.deal_number,
            "deal_type": d.deal_type,
            "commodity": d.commodity,
            "quantity": d.quantity,
            "unit": d.unit,
            "buying_price": d.buying_price,
            "selling_price": d.selling_price,
            "margin": d.margin,
            "supplier_name": d.supplier_name,
            "buyer_name": d.buyer_name,
            "origin_country": d.origin_country,
            "destination_country": d.destination_country,
            "status": d.status,
            "deal_date": str(d.deal_date) if d.deal_date else None,
            "delivery_date": str(d.delivery_date) if d.delivery_date else None,
            "lc_number": d.lc_number,
            "notes": d.notes,
        }
        for d in deals
    ]


@router.post("/deals", status_code=201)
async def create_deal(
    body: TradingDealCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    deal = TradingDeal(organization_id=current_user.organization_id, **body.model_dump())
    db.add(deal)
    await db.commit()
    await db.refresh(deal)
    return {"id": str(deal.id), "deal_number": deal.deal_number}


# ── Payments ──────────────────────────────────────────────────────────────────


@router.get("/payments")
async def list_deal_payments(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(DealPayment)
        .where(DealPayment.organization_id == current_user.organization_id, DealPayment.is_deleted == False)
        .order_by(DealPayment.created_at.desc())
    )
    payments = result.scalars().all()
    return [
        {
            "id": str(p.id),
            "deal_id": str(p.deal_id),
            "payment_date": str(p.payment_date) if p.payment_date else None,
            "amount": p.amount,
            "payment_type": p.payment_type,
            "bank_reference": p.bank_reference,
            "notes": p.notes,
        }
        for p in payments
    ]


@router.post("/payments", status_code=201)
async def create_deal_payment(
    body: DealPaymentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payment = DealPayment(organization_id=current_user.organization_id, **body.model_dump())
    db.add(payment)
    await db.commit()
    await db.refresh(payment)
    return {"id": str(payment.id)}


# ── Commodity Prices ──────────────────────────────────────────────────────────


@router.get("/prices")
async def list_commodity_prices(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(CommodityPrice)
        .where(CommodityPrice.organization_id == current_user.organization_id, CommodityPrice.is_deleted == False)
        .order_by(CommodityPrice.date.desc())
    )
    prices = result.scalars().all()
    return [
        {
            "id": str(cp.id),
            "commodity": cp.commodity,
            "unit": cp.unit,
            "buy_price": cp.buy_price,
            "sell_price": cp.sell_price,
            "market": cp.market,
            "date": str(cp.date) if cp.date else None,
            "notes": cp.notes,
        }
        for cp in prices
    ]


@router.post("/prices", status_code=201)
async def create_commodity_price(
    body: CommodityPriceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    price = CommodityPrice(organization_id=current_user.organization_id, **body.model_dump())
    db.add(price)
    await db.commit()
    await db.refresh(price)
    return {"id": str(price.id)}


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def trading_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    async def count_by_status(status: DealStatus) -> int:
        r = await db.execute(
            select(func.count())
            .select_from(TradingDeal)
            .where(TradingDeal.organization_id == org_id, TradingDeal.is_deleted == False, TradingDeal.status == status)
        )
        return int(r.scalar() or 0)

    totals = await db.execute(
        select(
            func.coalesce(func.sum(TradingDeal.buying_price * TradingDeal.quantity), 0),
            func.coalesce(func.sum(TradingDeal.selling_price * TradingDeal.quantity), 0),
            func.coalesce(func.sum(TradingDeal.margin * TradingDeal.quantity), 0),
        ).where(TradingDeal.organization_id == org_id, TradingDeal.is_deleted == False)
    )
    row = totals.one()

    return {
        "pipeline": {
            "negotiating": await count_by_status(DealStatus.NEGOTIATING),
            "confirmed": await count_by_status(DealStatus.CONFIRMED),
            "in_transit": await count_by_status(DealStatus.IN_TRANSIT),
            "delivered": await count_by_status(DealStatus.DELIVERED),
        },
        "total_buy_value": float(row[0]),
        "total_sell_value": float(row[1]),
        "total_margin": float(row[2]),
    }
