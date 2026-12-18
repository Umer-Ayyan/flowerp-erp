from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import date, timedelta
from typing import Optional

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.sales.models.order import SalesOrder, SalesOrderStatus
from app.modules.sales.models.invoice import Invoice, InvoiceStatus
from app.modules.inventory.models.stock import StockLevel
from app.modules.inventory.models.product import Product
from app.modules.hr.models.employee import Employee, EmployeeStatus
from app.modules.sales.models.customer import Customer
from app.modules.purchasing.models.purchase_order import PurchaseOrder, POStatus

router = APIRouter()


@router.get("")
@router.get("/stats")
async def get_dashboard_stats(
    current_user: User = Depends(require_permissions(Permission.VIEW_REPORTS)),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    today = date.today()
    month_start = today.replace(day=1)

    orders_today = await db.execute(
        select(func.count(SalesOrder.id), func.sum(SalesOrder.total_amount)).where(
            SalesOrder.organization_id == org_id,
            SalesOrder.order_date == today,
            SalesOrder.status != SalesOrderStatus.CANCELLED,
            SalesOrder.is_deleted == False,
        )
    )
    ot_row = orders_today.first()

    revenue_month = await db.execute(
        select(func.sum(Invoice.total_amount)).where(
            Invoice.organization_id == org_id,
            Invoice.invoice_date >= month_start,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID]),
            Invoice.is_deleted == False,
        )
    )

    total_products = await db.execute(
        select(func.count(Product.id)).where(
            Product.organization_id == org_id,
            Product.is_deleted == False,
        )
    )

    low_stock = await db.execute(
        select(func.count(StockLevel.id)).where(
            StockLevel.organization_id == org_id,
            StockLevel.quantity_on_hand <= Product.reorder_point,
            StockLevel.product_id == Product.id,
        )
    )

    pending_deliveries = await db.execute(
        select(func.count(SalesOrder.id)).where(
            SalesOrder.organization_id == org_id,
            SalesOrder.status.in_(
                [
                    SalesOrderStatus.APPROVED,
                    SalesOrderStatus.PICKING,
                    SalesOrderStatus.PICKED,
                    SalesOrderStatus.DISPATCHED,
                ]
            ),
            SalesOrder.is_deleted == False,
        )
    )

    overdue_invoices = await db.execute(
        select(func.count(Invoice.id), func.sum(Invoice.balance_due)).where(
            Invoice.organization_id == org_id,
            Invoice.due_date < today,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]),
            Invoice.is_deleted == False,
        )
    )
    oi_row = overdue_invoices.first()

    total_employees = await db.execute(
        select(func.count(Employee.id)).where(
            Employee.organization_id == org_id,
            Employee.status == EmployeeStatus.ACTIVE,
            Employee.is_deleted == False,
        )
    )

    total_customers = await db.execute(
        select(func.count(Customer.id)).where(
            Customer.organization_id == org_id,
            Customer.is_deleted == False,
        )
    )
    open_pos = await db.execute(
        select(func.count(PurchaseOrder.id)).where(
            PurchaseOrder.organization_id == org_id,
            PurchaseOrder.is_deleted == False,
            PurchaseOrder.status.in_([POStatus.APPROVED, POStatus.PARTIALLY_RECEIVED]),
        )
    )

    monthly_revenue_value = float(revenue_month.scalar() or 0)
    low_stock_count = low_stock.scalar() or 0
    pending_orders = pending_deliveries.scalar() or 0
    total_customers_count = total_customers.scalar() or 0
    open_pos_count = open_pos.scalar() or 0
    total_employees_count = total_employees.scalar() or 0

    return {
        "orders_today": ot_row[0] or 0,
        "revenue_today": float(ot_row[1] or 0),
        "revenue_this_month": monthly_revenue_value,
        "total_products": total_products.scalar() or 0,
        "low_stock_items": low_stock_count,
        "pending_deliveries": pending_orders,
        "overdue_invoices_count": oi_row[0] or 0,
        "overdue_invoices_amount": float(oi_row[1] or 0),
        "total_active_employees": total_employees_count,
        "today_sales": float(ot_row[1] or 0),
        "today_orders": ot_row[0] or 0,
        "monthly_revenue": monthly_revenue_value,
        "total_customers": total_customers_count,
        "new_customers_month": 0,
        "low_stock_count": low_stock_count,
        "pending_orders": pending_orders,
        "open_purchase_orders": open_pos_count,
        "overdue_payments": float(oi_row[1] or 0),
        "total_employees": total_employees_count,
    }


@router.get("/sales-trend")
async def get_sales_trend(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(require_permissions(Permission.VIEW_REPORTS)),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    from_date = date.today() - timedelta(days=days)

    result = await db.execute(
        select(
            func.date_trunc("day", SalesOrder.order_date).label("day"),
            func.count(SalesOrder.id).label("orders"),
            func.sum(SalesOrder.total_amount).label("revenue"),
        )
        .where(
            SalesOrder.organization_id == org_id,
            SalesOrder.order_date >= from_date,
            SalesOrder.status != SalesOrderStatus.CANCELLED,
            SalesOrder.is_deleted == False,
        )
        .group_by("day")
        .order_by("day")
    )

    return [
        {
            "date": row.day.strftime("%Y-%m-%d") if row.day else None,
            "orders": row.orders,
            "revenue": float(row.revenue or 0),
        }
        for row in result.all()
    ]


@router.get("/top-products")
async def get_top_products(
    limit: int = Query(10, ge=1, le=50),
    from_date: Optional[date] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_REPORTS)),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.sales.models.order import SalesOrderItem

    org_id = current_user.organization_id
    if not from_date:
        from_date = date.today().replace(day=1)

    result = await db.execute(
        select(
            Product.id,
            Product.name,
            Product.sku,
            func.sum(SalesOrderItem.quantity_ordered).label("qty_sold"),
            func.sum(SalesOrderItem.line_total).label("revenue"),
        )
        .join(SalesOrderItem, SalesOrderItem.product_id == Product.id)
        .join(SalesOrder, SalesOrder.id == SalesOrderItem.order_id)
        .where(
            SalesOrder.organization_id == org_id,
            SalesOrder.order_date >= from_date,
            SalesOrder.status != SalesOrderStatus.CANCELLED,
            SalesOrder.is_deleted == False,
        )
        .group_by(Product.id, Product.name, Product.sku)
        .order_by(func.sum(SalesOrderItem.line_total).desc())
        .limit(limit)
    )

    return [
        {
            "product_id": str(row.id),
            "product_name": row.name,
            "sku": row.sku,
            "qty_sold": float(row.qty_sold or 0),
            "revenue": float(row.revenue or 0),
        }
        for row in result.all()
    ]


@router.get("/stock-valuation")
async def get_stock_valuation(
    current_user: User = Depends(require_permissions(Permission.VIEW_REPORTS)),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id

    result = await db.execute(
        select(
            Product.name,
            Product.sku,
            StockLevel.quantity_on_hand,
            StockLevel.average_cost,
            (StockLevel.quantity_on_hand * StockLevel.average_cost).label("value"),
        )
        .join(StockLevel, StockLevel.product_id == Product.id)
        .where(
            StockLevel.organization_id == org_id,
            StockLevel.quantity_on_hand > 0,
            Product.is_deleted == False,
        )
        .order_by(func.desc("value"))
    )

    rows = result.all()
    total_value = sum(float(r.value or 0) for r in rows)

    return {
        "total_stock_value": total_value,
        "items": [
            {
                "product_name": r.name,
                "sku": r.sku,
                "qty_on_hand": float(r.quantity_on_hand),
                "average_cost": float(r.average_cost),
                "value": float(r.value or 0),
            }
            for r in rows
        ],
    }
