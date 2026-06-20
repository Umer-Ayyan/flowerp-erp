from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timedelta, timezone

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.restaurant.models.restaurant import RestaurantOrder, OrderItem, OrderStatus, OrderType

router = APIRouter()


@router.get("/summary")
async def restaurant_summary(
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    since = datetime.now(timezone.utc) - timedelta(days=days)

    # Revenue & order stats
    stats = await db.execute(
        select(
            func.count().label("total_orders"),
            func.sum(RestaurantOrder.total).label("revenue"),
            func.avg(RestaurantOrder.total).label("avg_order"),
        ).where(
            RestaurantOrder.organization_id == org_id,
            RestaurantOrder.is_deleted == False,
            RestaurantOrder.status == OrderStatus.PAID,
            RestaurantOrder.created_at >= since,
        )
    )
    s = stats.first()

    # Orders by type
    by_type = await db.execute(
        select(RestaurantOrder.order_type, func.count().label("cnt"), func.sum(RestaurantOrder.total).label("revenue"))
        .where(
            RestaurantOrder.organization_id == org_id,
            RestaurantOrder.is_deleted == False,
            RestaurantOrder.status == OrderStatus.PAID,
            RestaurantOrder.created_at >= since,
        )
        .group_by(RestaurantOrder.order_type)
    )
    by_type_data = {r.order_type: {"count": r.cnt, "revenue": float(r.revenue or 0)} for r in by_type}

    # Top selling items
    top_items = await db.execute(
        select(
            OrderItem.item_name,
            func.sum(OrderItem.qty).label("qty_sold"),
            func.sum(OrderItem.line_total).label("revenue"),
        )
        .join(RestaurantOrder, RestaurantOrder.id == OrderItem.order_id)
        .where(
            OrderItem.organization_id == org_id,
            OrderItem.is_deleted == False,
            RestaurantOrder.status == OrderStatus.PAID,
            RestaurantOrder.created_at >= since,
        )
        .group_by(OrderItem.item_name)
        .order_by(func.sum(OrderItem.qty).desc())
        .limit(10)
    )
    top_items_data = [
        {"item_name": r.item_name, "qty_sold": float(r.qty_sold or 0), "revenue": float(r.revenue or 0)}
        for r in top_items
    ]

    # Daily revenue trend
    daily = await db.execute(
        select(
            func.date_trunc('day', RestaurantOrder.created_at).label("day"),
            func.count().label("orders"),
            func.sum(RestaurantOrder.total).label("revenue"),
        )
        .where(
            RestaurantOrder.organization_id == org_id,
            RestaurantOrder.is_deleted == False,
            RestaurantOrder.status == OrderStatus.PAID,
            RestaurantOrder.created_at >= since,
        )
        .group_by(func.date_trunc('day', RestaurantOrder.created_at))
        .order_by(func.date_trunc('day', RestaurantOrder.created_at))
    )
    daily_data = [
        {"day": r.day.strftime("%Y-%m-%d") if r.day else None, "orders": r.orders, "revenue": float(r.revenue or 0)}
        for r in daily
    ]

    return {
        "period_days": days,
        "total_orders": s.total_orders or 0,
        "revenue": float(s.revenue or 0),
        "avg_order_value": round(float(s.avg_order or 0), 2),
        "by_type": by_type_data,
        "top_items": top_items_data,
        "daily_trend": daily_data,
    }
