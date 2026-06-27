from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.restaurant.models.restaurant import (
    RestaurantOrder,
    OrderItem,
    RestaurantTable,
    OrderStatus,
    TableStatus,
    ItemStatus,
    PaymentMethod,
    MenuItem,
)

router = APIRouter()


def _order_dict(o: RestaurantOrder) -> dict:
    return {
        "id": str(o.id),
        "order_no": o.order_no,
        "table_id": str(o.table_id) if o.table_id else None,
        "order_type": o.order_type,
        "status": o.status,
        "customer_name": o.customer_name,
        "customer_phone": o.customer_phone,
        "delivery_address": o.delivery_address,
        "waiter": o.waiter,
        "guests": o.guests,
        "notes": o.notes,
        "subtotal": o.subtotal,
        "discount_pct": o.discount_pct,
        "discount_amount": o.discount_amount,
        "tax_amount": o.tax_amount,
        "total": o.total,
        "paid_amount": o.paid_amount,
        "payment_method": o.payment_method,
        "paid_at": o.paid_at.isoformat() if o.paid_at else None,
        "items": [
            {
                "id": str(i.id),
                "menu_item_id": str(i.menu_item_id) if i.menu_item_id else None,
                "item_name": i.item_name,
                "variant": i.variant,
                "qty": i.qty,
                "unit_price": i.unit_price,
                "discount": i.discount,
                "tax_rate": i.tax_rate,
                "line_total": i.line_total,
                "notes": i.notes,
                "status": i.status,
                "kot_sent": i.kot_sent,
            }
            for i in (o.items or [])
        ],
        "created_at": o.created_at.isoformat() if o.created_at else None,
    }


def _calc_totals(items_data: list, discount_pct: float = 0) -> dict:
    subtotal = sum(float(i["qty"]) * float(i["unit_price"]) for i in items_data)
    discount_amount = subtotal * (discount_pct / 100)
    after_discount = subtotal - discount_amount
    tax_amount = sum(
        (float(i["qty"]) * float(i["unit_price"])) * (float(i.get("tax_rate", 0)) / 100) for i in items_data
    )
    total = after_discount + tax_amount
    return {
        "subtotal": round(subtotal, 2),
        "discount_amount": round(discount_amount, 2),
        "tax_amount": round(tax_amount, 2),
        "total": round(total, 2),
    }


@router.get("")
async def list_orders(
    status: str | None = None,
    order_type: str | None = None,
    table_id: str | None = None,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(RestaurantOrder).where(
        RestaurantOrder.organization_id == current_user.organization_id,
        RestaurantOrder.is_deleted == False,
    )
    if status:
        q = q.where(RestaurantOrder.status == status)
    if order_type:
        q = q.where(RestaurantOrder.order_type == order_type)
    if table_id:
        q = q.where(RestaurantOrder.table_id == uuid.UUID(table_id))
    q = q.order_by(RestaurantOrder.created_at.desc()).limit(limit)
    result = await db.execute(q)
    orders = result.scalars().all()
    for o in orders:
        await db.refresh(o, ["items"])
    return [_order_dict(o) for o in orders]


@router.get("/kitchen")
async def kitchen_display(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Active orders for kitchen display — items not yet served."""
    q = (
        select(RestaurantOrder)
        .where(
            RestaurantOrder.organization_id == current_user.organization_id,
            RestaurantOrder.is_deleted == False,
            RestaurantOrder.status.in_([OrderStatus.CONFIRMED, OrderStatus.PREPARING]),
        )
        .order_by(RestaurantOrder.created_at)
    )
    result = await db.execute(q)
    orders = result.scalars().all()
    for o in orders:
        await db.refresh(o, ["items"])
    return [_order_dict(o) for o in orders]


@router.post("", status_code=201)
async def create_order(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count = await db.execute(
        select(func.count()).where(RestaurantOrder.organization_id == current_user.organization_id)
    )
    n = (count.scalar() or 0) + 1
    order_no = payload.get("order_no") or f"ORD-{n:05d}"

    raw_items = payload.get("items", [])
    discount_pct = float(payload.get("discount_pct", 0))

    # Resolve each item: auto-fill unit_price and item_name from MenuItem when missing
    resolved_items = []
    for i in raw_items:
        item_dict = dict(i)
        if i.get("menu_item_id") and (item_dict.get("unit_price") is None or item_dict.get("item_name") is None):
            try:
                mi_id = uuid.UUID(str(i["menu_item_id"]))
            except (ValueError, AttributeError):
                raise HTTPException(
                    status_code=422,
                    detail={"error": "VALIDATION_ERROR", "message": "menu_item_id must be a valid UUID"},
                )
            mi_result = await db.execute(select(MenuItem).where(MenuItem.id == mi_id))
            mi = mi_result.scalar_one_or_none()
            if mi:
                if item_dict.get("unit_price") is None:
                    item_dict["unit_price"] = float(mi.price)
                if item_dict.get("item_name") is None:
                    item_dict["item_name"] = mi.name
        if item_dict.get("unit_price") is None:
            raise HTTPException(
                status_code=422,
                detail={
                    "error": "VALIDATION_ERROR",
                    "message": "each order item requires unit_price or a valid menu_item_id",
                },
            )
        if item_dict.get("item_name") is None:
            raise HTTPException(
                status_code=422,
                detail={
                    "error": "VALIDATION_ERROR",
                    "message": "each order item requires item_name or a valid menu_item_id",
                },
            )
        resolved_items.append(item_dict)

    totals = _calc_totals(resolved_items, discount_pct)

    order = RestaurantOrder(
        organization_id=current_user.organization_id,
        order_no=order_no,
        table_id=uuid.UUID(str(payload["table_id"])) if payload.get("table_id") else None,
        order_type=payload.get("order_type", "dine_in"),
        status=OrderStatus.PENDING,
        customer_name=payload.get("customer_name"),
        customer_phone=payload.get("customer_phone"),
        delivery_address=payload.get("delivery_address"),
        waiter=payload.get("waiter"),
        guests=int(payload.get("guests", 1)),
        notes=payload.get("notes"),
        discount_pct=discount_pct,
        **totals,
    )
    db.add(order)
    await db.flush()

    for i in resolved_items:
        line_total = float(i["qty"]) * float(i["unit_price"])
        db.add(
            OrderItem(
                organization_id=current_user.organization_id,
                order_id=order.id,
                menu_item_id=uuid.UUID(str(i["menu_item_id"])) if i.get("menu_item_id") else None,
                item_name=i["item_name"],
                variant=i.get("variant"),
                qty=float(i["qty"]),
                unit_price=float(i["unit_price"]),
                discount=float(i.get("discount", 0)),
                tax_rate=float(i.get("tax_rate", 0)),
                line_total=round(line_total, 2),
                notes=i.get("notes"),
                status=ItemStatus.PENDING,
                kot_sent=False,
            )
        )

    # Mark table as occupied
    if order.table_id:
        tbl_result = await db.execute(select(RestaurantTable).where(RestaurantTable.id == order.table_id))
        tbl = tbl_result.scalar_one_or_none()
        if tbl:
            tbl.status = TableStatus.OCCUPIED
            tbl.current_order_id = order.id

    await db.commit()
    await db.refresh(order, ["items"])
    return _order_dict(order)


@router.get("/{order_id}")
async def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RestaurantOrder).where(
            RestaurantOrder.id == uuid.UUID(order_id),
            RestaurantOrder.organization_id == current_user.organization_id,
        )
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")
    await db.refresh(o, ["items"])
    return _order_dict(o)


@router.put("/{order_id}/status")
async def update_order_status(
    order_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RestaurantOrder).where(
            RestaurantOrder.id == uuid.UUID(order_id),
            RestaurantOrder.organization_id == current_user.organization_id,
        )
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")

    new_status = payload["status"]
    o.status = new_status

    # When preparing, mark all pending items as preparing
    if new_status == OrderStatus.PREPARING:
        await db.refresh(o, ["items"])
        for item in o.items:
            if item.status == ItemStatus.PENDING:
                item.status = ItemStatus.PREPARING
                item.kot_sent = True

    # When paid, free up the table
    if new_status == OrderStatus.PAID:
        o.paid_amount = float(payload.get("paid_amount", o.total))
        o.payment_method = payload.get("payment_method", PaymentMethod.CASH)
        o.paid_at = datetime.now(timezone.utc)

        if o.table_id:
            tbl_result = await db.execute(select(RestaurantTable).where(RestaurantTable.id == o.table_id))
            tbl = tbl_result.scalar_one_or_none()
            if tbl:
                tbl.status = TableStatus.CLEANING
                tbl.current_order_id = None

    # Cancelled — free table too
    if new_status == OrderStatus.CANCELLED:
        if o.table_id:
            tbl_result = await db.execute(select(RestaurantTable).where(RestaurantTable.id == o.table_id))
            tbl = tbl_result.scalar_one_or_none()
            if tbl:
                tbl.status = TableStatus.AVAILABLE
                tbl.current_order_id = None

    await db.commit()
    await db.refresh(o, ["items"])
    return _order_dict(o)


@router.put("/{order_id}/add-items")
async def add_items_to_order(
    order_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add more items to an existing active order."""
    result = await db.execute(
        select(RestaurantOrder).where(
            RestaurantOrder.id == uuid.UUID(order_id),
            RestaurantOrder.organization_id == current_user.organization_id,
        )
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404, "Order not found")
    if o.status in [OrderStatus.PAID, OrderStatus.CANCELLED]:
        raise HTTPException(400, "Cannot add items to a closed order")

    for i in payload.get("items", []):
        line_total = float(i["qty"]) * float(i["unit_price"])
        db.add(
            OrderItem(
                organization_id=current_user.organization_id,
                order_id=o.id,
                menu_item_id=uuid.UUID(i["menu_item_id"]) if i.get("menu_item_id") else None,
                item_name=i["item_name"],
                variant=i.get("variant"),
                qty=float(i["qty"]),
                unit_price=float(i["unit_price"]),
                discount=float(i.get("discount", 0)),
                tax_rate=float(i.get("tax_rate", 0)),
                line_total=round(line_total, 2),
                notes=i.get("notes"),
                status=ItemStatus.PENDING,
                kot_sent=False,
            )
        )

    await db.flush()
    await db.refresh(o, ["items"])

    # Recalculate totals
    items_data = [{"qty": i.qty, "unit_price": i.unit_price, "tax_rate": i.tax_rate} for i in o.items]
    totals = _calc_totals(items_data, float(o.discount_pct))
    o.subtotal = totals["subtotal"]
    o.discount_amount = totals["discount_amount"]
    o.tax_amount = totals["tax_amount"]
    o.total = totals["total"]

    await db.commit()
    await db.refresh(o, ["items"])
    return _order_dict(o)


@router.put("/{order_id}/item/{item_id}/status")
async def update_item_status(
    order_id: str,
    item_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(OrderItem).where(
            OrderItem.id == uuid.UUID(item_id),
            OrderItem.order_id == uuid.UUID(order_id),
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Item not found")
    item.status = payload["status"]
    await db.commit()
    return {"id": str(item.id), "status": item.status}
