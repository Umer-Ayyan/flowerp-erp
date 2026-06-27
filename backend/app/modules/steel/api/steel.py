from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.steel.models.steel import SteelProduct, SteelOrder

router = APIRouter()


def _product_dict(p: SteelProduct) -> dict:
    return {
        "id": str(p.id),
        "name": p.name,
        "category": p.category,
        "grade": p.grade,
        "size": p.size,
        "unit": p.unit,
        "weight_per_unit": p.weight_per_unit,
        "quantity": p.quantity,
        "min_stock": p.min_stock,
        "cost_price": p.cost_price,
        "sale_price": p.sale_price,
        "supplier": p.supplier,
        "location": p.location,
        "is_low_stock": p.quantity <= p.min_stock,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _order_dict(o: SteelOrder) -> dict:
    return {
        "id": str(o.id),
        "order_number": o.order_number,
        "order_type": o.order_type,
        "party_name": o.party_name,
        "party_phone": o.party_phone,
        "order_date": o.order_date.isoformat() if o.order_date else None,
        "delivery_date": o.delivery_date.isoformat() if o.delivery_date else None,
        "items": o.items or [],
        "subtotal": o.subtotal,
        "discount": o.discount,
        "total_weight_kg": o.total_weight_kg,
        "total_amount": o.total_amount,
        "status": o.status,
        "payment_status": o.payment_status,
        "notes": o.notes,
        "created_at": o.created_at.isoformat() if o.created_at else None,
    }


# ── Products ──────────────────────────────────────────────────────────────────


@router.get("/products/low-stock")
async def list_low_stock(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SteelProduct).where(
            SteelProduct.tenant_id == current_user.tenant_id,
            SteelProduct.quantity <= SteelProduct.min_stock,
        )
    )
    return [_product_dict(p) for p in result.scalars()]


@router.get("/products")
async def list_products(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SteelProduct).where(SteelProduct.tenant_id == current_user.tenant_id).order_by(SteelProduct.name)
    )
    return [_product_dict(p) for p in result.scalars()]


@router.post("/products")
async def create_product(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    p = SteelProduct(tenant_id=current_user.tenant_id, **{k: v for k, v in data.items() if hasattr(SteelProduct, k)})
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return _product_dict(p)


@router.put("/products/{product_id}")
async def update_product(
    product_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(SteelProduct).where(
            SteelProduct.id == uuid.UUID(product_id), SteelProduct.tenant_id == current_user.tenant_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Product not found")
    for field in [
        "name",
        "category",
        "grade",
        "size",
        "unit",
        "weight_per_unit",
        "quantity",
        "min_stock",
        "cost_price",
        "sale_price",
        "supplier",
        "location",
    ]:
        if field in data:
            setattr(p, field, data[field])
    await db.commit()
    await db.refresh(p)
    return _product_dict(p)


# ── Orders ────────────────────────────────────────────────────────────────────


@router.get("/orders")
async def list_orders(
    order_type: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(SteelOrder).where(SteelOrder.tenant_id == current_user.tenant_id)
    if order_type:
        q = q.where(SteelOrder.order_type == order_type)
    result = await db.execute(q.order_by(SteelOrder.created_at.desc()))
    return [_order_dict(o) for o in result.scalars()]


@router.post("/orders")
async def create_order(data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    year = datetime.now(timezone.utc).year
    count_result = await db.execute(
        select(func.count()).select_from(SteelOrder).where(SteelOrder.tenant_id == current_user.tenant_id)
    )
    count = count_result.scalar() or 0
    prefix = "PO" if data.get("order_type") == "purchase" else "SO"
    order_number = f"{prefix}-{year}-{(count + 1):04d}"

    o = SteelOrder(
        tenant_id=current_user.tenant_id,
        order_number=order_number,
        order_type=data.get("order_type", "sale"),
        party_name=data.get("party_name", ""),
        party_phone=data.get("party_phone"),
        order_date=date.fromisoformat(data["order_date"]) if data.get("order_date") else date.today(),
        delivery_date=date.fromisoformat(data["delivery_date"]) if data.get("delivery_date") else None,
        items=data.get("items", []),
        subtotal=float(data.get("subtotal", 0)),
        discount=float(data.get("discount", 0)),
        total_weight_kg=float(data.get("total_weight_kg", 0)),
        total_amount=float(data.get("total_amount", 0)),
        notes=data.get("notes"),
    )
    db.add(o)
    await db.commit()
    await db.refresh(o)
    return _order_dict(o)


@router.get("/orders/{order_id}")
async def get_order(order_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SteelOrder).where(SteelOrder.id == uuid.UUID(order_id), SteelOrder.tenant_id == current_user.tenant_id)
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")
    return _order_dict(o)


@router.put("/orders/{order_id}")
async def update_order(
    order_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(SteelOrder).where(SteelOrder.id == uuid.UUID(order_id), SteelOrder.tenant_id == current_user.tenant_id)
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")
    for field in [
        "status",
        "payment_status",
        "notes",
        "delivery_date",
        "items",
        "subtotal",
        "discount",
        "total_weight_kg",
        "total_amount",
    ]:
        if field in data:
            setattr(o, field, data[field])
    await db.commit()
    await db.refresh(o)
    return _order_dict(o)


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def steel_dashboard(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = date.today()

    stock_value_result = await db.execute(
        select(func.coalesce(func.sum(SteelProduct.quantity * SteelProduct.cost_price), 0)).where(
            SteelProduct.tenant_id == current_user.tenant_id
        )
    )
    stock_value = float(stock_value_result.scalar() or 0)

    today_sales_result = await db.execute(
        select(func.coalesce(func.sum(SteelOrder.total_amount), 0)).where(
            SteelOrder.tenant_id == current_user.tenant_id,
            SteelOrder.order_type == "sale",
            func.date(SteelOrder.created_at) == today,
        )
    )
    today_sales = float(today_sales_result.scalar() or 0)

    pending_result = await db.execute(
        select(func.count())
        .select_from(SteelOrder)
        .where(
            SteelOrder.tenant_id == current_user.tenant_id,
            SteelOrder.status == "pending",
        )
    )
    pending_orders = pending_result.scalar() or 0

    low_stock_result = await db.execute(
        select(func.count())
        .select_from(SteelProduct)
        .where(
            SteelProduct.tenant_id == current_user.tenant_id,
            SteelProduct.quantity <= SteelProduct.min_stock,
        )
    )
    low_stock_count = low_stock_result.scalar() or 0

    return {
        "stock_value": stock_value,
        "today_sales": today_sales,
        "pending_orders": pending_orders,
        "low_stock_count": low_stock_count,
    }
