from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import date, timedelta
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization
from app.modules.sales.models.invoice import Invoice, InvoiceStatus
from app.modules.finance.models.payment import Payment, PaymentType
from app.modules.inventory.models.stock import StockMovement, StockLevel
from app.modules.inventory.models.product import Product
from app.shared.utils.pdf import generate_stock_report_pdf

router = APIRouter()


@router.get("/ar-aging")
async def get_ar_aging(
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    """Accounts Receivable Aging Report."""
    org_id = current_user.organization_id
    today = date.today()

    result = await db.execute(
        select(Invoice).where(
            Invoice.organization_id == org_id,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]),
            Invoice.is_deleted == False,
        )
    )
    invoices = result.scalars().all()

    buckets = {
        "current": {"count": 0, "amount": 0},
        "1_30": {"count": 0, "amount": 0},
        "31_60": {"count": 0, "amount": 0},
        "61_90": {"count": 0, "amount": 0},
        "over_90": {"count": 0, "amount": 0},
    }

    for inv in invoices:
        days_overdue = (today - inv.due_date).days
        balance = float(inv.balance_due)

        if days_overdue <= 0:
            buckets["current"]["count"] += 1
            buckets["current"]["amount"] += balance
        elif days_overdue <= 30:
            buckets["1_30"]["count"] += 1
            buckets["1_30"]["amount"] += balance
        elif days_overdue <= 60:
            buckets["31_60"]["count"] += 1
            buckets["31_60"]["amount"] += balance
        elif days_overdue <= 90:
            buckets["61_90"]["count"] += 1
            buckets["61_90"]["amount"] += balance
        else:
            buckets["over_90"]["count"] += 1
            buckets["over_90"]["amount"] += balance

    return {
        "generated_at": today.isoformat(),
        "buckets": buckets,
        "total": sum(b["amount"] for b in buckets.values()),
    }


@router.get("/profit-loss")
async def get_profit_loss(
    from_date: date = Query(...),
    to_date: date = Query(...),
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    """Simplified P&L report."""
    org_id = current_user.organization_id

    revenue_result = await db.execute(
        select(func.sum(Invoice.total_amount)).where(
            Invoice.organization_id == org_id,
            Invoice.invoice_date >= from_date,
            Invoice.invoice_date <= to_date,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID]),
            Invoice.is_deleted == False,
        )
    )
    total_revenue = float(revenue_result.scalar() or 0)

    cogs_result = await db.execute(
        select(func.sum(
            StockMovement.quantity * StockMovement.unit_cost * -1
        )).where(
            StockMovement.organization_id == org_id,
            StockMovement.movement_type == "out",
            StockMovement.reference_type == "sales_order",
            StockMovement.created_at >= from_date,
            StockMovement.created_at <= to_date,
        )
    )
    cogs = float(cogs_result.scalar() or 0)

    gross_profit = total_revenue - cogs
    gross_margin = (gross_profit / total_revenue * 100) if total_revenue > 0 else 0

    from app.modules.finance.models.expense import Expense, ExpenseStatus
    expenses_result = await db.execute(
        select(func.sum(Expense.total_amount)).where(
            Expense.organization_id == org_id,
            Expense.expense_date >= from_date,
            Expense.expense_date <= to_date,
            Expense.status.in_([ExpenseStatus.APPROVED, ExpenseStatus.PAID]),
            Expense.is_deleted == False,
        )
    )
    total_expenses = float(expenses_result.scalar() or 0)

    net_profit = gross_profit - total_expenses
    net_margin = (net_profit / total_revenue * 100) if total_revenue > 0 else 0

    return {
        "period": {"from": from_date.isoformat(), "to": to_date.isoformat()},
        "revenue": total_revenue,
        "cost_of_goods_sold": cogs,
        "gross_profit": gross_profit,
        "gross_margin_percent": round(gross_margin, 2),
        "operating_expenses": total_expenses,
        "net_profit": net_profit,
        "net_margin_percent": round(net_margin, 2),
    }


@router.get("/inventory-movement")
async def get_inventory_movement_report(
    from_date: date = Query(...),
    to_date: date = Query(...),
    warehouse_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    """Stock movement report per product."""
    org_id = current_user.organization_id

    query = select(
        Product.id,
        Product.name,
        Product.sku,
        func.sum(
            func.case((StockMovement.quantity > 0, StockMovement.quantity), else_=0)
        ).label("total_in"),
        func.sum(
            func.case((StockMovement.quantity < 0, StockMovement.quantity * -1), else_=0)
        ).label("total_out"),
    ).join(StockMovement, StockMovement.product_id == Product.id
    ).where(
        StockMovement.organization_id == org_id,
        StockMovement.created_at >= from_date,
        StockMovement.created_at <= to_date,
        Product.is_deleted == False,
    ).group_by(Product.id, Product.name, Product.sku
    ).order_by(Product.name)

    if warehouse_id:
        query = query.where(StockMovement.warehouse_id == warehouse_id)

    result = await db.execute(query)

    return [
        {
            "product_id": str(r.id),
            "product_name": r.name,
            "sku": r.sku,
            "total_in": float(r.total_in or 0),
            "total_out": float(r.total_out or 0),
            "net_movement": float(r.total_in or 0) - float(r.total_out or 0),
        }
        for r in result.all()
    ]


@router.get("/stock-valuation/pdf")
async def stock_valuation_pdf(
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    org_result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_result.scalar_one()

    stock_query = await db.execute(
        select(
            Product.name.label("product_name"),
            Product.sku,
            StockLevel.quantity_on_hand,
            StockLevel.average_cost,
            (StockLevel.quantity_on_hand * StockLevel.average_cost).label("value"),
        ).join(StockLevel, StockLevel.product_id == Product.id).where(
            Product.organization_id == current_user.organization_id,
            Product.is_deleted == False,
        )
    )
    rows = stock_query.all()

    items = [
        {
            "product_name": r.product_name,
            "sku": r.sku,
            "qty_on_hand": float(r.quantity_on_hand),
            "average_cost": float(r.average_cost),
            "value": float(r.value or 0),
        }
        for r in rows
    ]
    total_value = sum(i["value"] for i in items)

    pdf_bytes = generate_stock_report_pdf({"items": items, "total_stock_value": total_value}, org.name)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="stock-valuation.pdf"'},
    )


@router.get("/balance-sheet")
async def get_balance_sheet(
    as_of: date = Query(default=None),
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    """Balance Sheet — Assets, Liabilities, Equity as of a given date."""
    from app.modules.purchasing.models.purchase_order import PurchaseOrder, POStatus
    from app.modules.sales.models.order import SalesOrder
    from app.modules.finance.models.expense import Expense, ExpenseStatus

    org_id = current_user.organization_id
    today = as_of or date.today()

    # ── ASSETS ───────────────────────────────────────────────────────────────

    # 1. Inventory value (stock on hand)
    inv_res = await db.execute(
        select(func.sum(StockLevel.quantity_on_hand * StockLevel.average_cost)).where(
            StockLevel.organization_id == org_id,
        )
    )
    inventory_value = float(inv_res.scalar() or 0)

    # 2. Accounts Receivable — invoices issued but not fully paid
    ar_res = await db.execute(
        select(func.sum(Invoice.total_amount - Invoice.paid_amount)).where(
            Invoice.organization_id == org_id,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID]),
            Invoice.invoice_date <= today,
            Invoice.is_deleted == False,
        )
    )
    accounts_receivable = float(ar_res.scalar() or 0)

    # 3. Cash & Bank — payments received (inflows) minus payments made (outflows)
    cash_inflow_res = await db.execute(
        select(func.sum(Payment.amount)).where(
            Payment.organization_id == org_id,
            Payment.payment_type == PaymentType.RECEIPT,
            Payment.payment_date <= today,
            Payment.is_deleted == False,
        )
    )
    cash_inflow = float(cash_inflow_res.scalar() or 0)

    cash_outflow_res = await db.execute(
        select(func.sum(Payment.amount)).where(
            Payment.organization_id == org_id,
            Payment.payment_type == PaymentType.PAYMENT,
            Payment.payment_date <= today,
            Payment.is_deleted == False,
        )
    )
    cash_outflow = float(cash_outflow_res.scalar() or 0)
    cash_and_bank = cash_inflow - cash_outflow

    total_assets = inventory_value + accounts_receivable + cash_and_bank

    # ── LIABILITIES ──────────────────────────────────────────────────────────

    # Accounts Payable — POs received but not fully paid
    ap_res = await db.execute(
        select(func.sum(PurchaseOrder.total_amount - PurchaseOrder.paid_amount)).where(
            PurchaseOrder.organization_id == org_id,
            PurchaseOrder.status.notin_([POStatus.DRAFT, POStatus.CANCELLED]),
            PurchaseOrder.order_date <= today,
            PurchaseOrder.is_deleted == False,
        )
    )
    accounts_payable = float(ap_res.scalar() or 0)
    accounts_payable = max(accounts_payable, 0)

    total_liabilities = accounts_payable

    # ── EQUITY ───────────────────────────────────────────────────────────────
    # Revenue (all time up to today)
    rev_res = await db.execute(
        select(func.sum(Invoice.total_amount)).where(
            Invoice.organization_id == org_id,
            Invoice.status.in_([InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID]),
            Invoice.invoice_date <= today,
            Invoice.is_deleted == False,
        )
    )
    total_revenue = float(rev_res.scalar() or 0)

    # COGS
    cogs_res = await db.execute(
        select(func.sum(StockMovement.quantity * StockMovement.unit_cost * -1)).where(
            StockMovement.organization_id == org_id,
            StockMovement.movement_type == "out",
            StockMovement.reference_type == "sales_order",
            StockMovement.created_at.cast(date) <= today,
        )
    )
    cogs = float(cogs_res.scalar() or 0)

    exp_res = await db.execute(
        select(func.sum(Expense.total_amount)).where(
            Expense.organization_id == org_id,
            Expense.status.in_([ExpenseStatus.APPROVED, ExpenseStatus.PAID]),
            Expense.expense_date <= today,
            Expense.is_deleted == False,
        )
    )
    total_expenses = float(exp_res.scalar() or 0)

    retained_earnings = total_revenue - cogs - total_expenses
    total_equity = retained_earnings

    return {
        "as_of": today.isoformat(),
        "assets": {
            "cash_and_bank": round(cash_and_bank, 2),
            "accounts_receivable": round(accounts_receivable, 2),
            "inventory": round(inventory_value, 2),
            "total": round(total_assets, 2),
        },
        "liabilities": {
            "accounts_payable": round(accounts_payable, 2),
            "total": round(total_liabilities, 2),
        },
        "equity": {
            "retained_earnings": round(retained_earnings, 2),
            "total": round(total_equity, 2),
        },
        "total_liabilities_and_equity": round(total_liabilities + total_equity, 2),
        "net_worth": round(total_assets - total_liabilities, 2),
        "summary": {
            "total_revenue": round(total_revenue, 2),
            "cogs": round(cogs, 2),
            "gross_profit": round(total_revenue - cogs, 2),
            "expenses": round(total_expenses, 2),
            "net_profit": round(retained_earnings, 2),
        }
    }
