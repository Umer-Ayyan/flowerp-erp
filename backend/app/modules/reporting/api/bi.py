"""
Business Intelligence — aggregated cross-module analytics endpoint.
Single call returns KPIs + charts data for the BI Dashboard.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User

router = APIRouter()


async def _safe_scalar(db, query, default=0):
    try:
        result = await db.scalar(query)
        return result if result is not None else default
    except Exception:
        return default


@router.get("/summary")
async def bi_summary(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    since = datetime.now(timezone.utc) - timedelta(days=days)
    since_date = since.date()
    datetime.now(timezone.utc).date()

    result = {}

    # ── Sales KPIs ───────────────────────────────────────────────────────────
    try:
        sales_row = await db.execute(
            text("""
            SELECT
                COUNT(*) as order_count,
                COALESCE(SUM(total_amount), 0) as revenue,
                COALESCE(AVG(total_amount), 0) as avg_order
            FROM invoices
            WHERE organization_id = :org
              AND deleted_at IS NULL
              AND invoice_date >= :since
        """),
            {"org": org_id, "since": since_date},
        )
        r = sales_row.fetchone()
        result["sales"] = {
            "order_count": int(r[0] or 0),
            "revenue": float(r[1] or 0),
            "avg_order": float(r[2] or 0),
        }
    except Exception:
        result["sales"] = {"order_count": 0, "revenue": 0.0, "avg_order": 0.0}

    # ── Finance KPIs ─────────────────────────────────────────────────────────
    try:
        income_row = await db.execute(
            text("""
            SELECT COALESCE(SUM(amount), 0)
            FROM payments
            WHERE organization_id = :org
              AND deleted_at IS NULL
              AND payment_date >= :since
              AND payment_type = 'CUSTOMER_RECEIPT'
        """),
            {"org": org_id, "since": since_date},
        )
        income = float(income_row.scalar() or 0)
    except Exception:
        income = 0.0

    try:
        expenses_row = await db.execute(
            text("""
            SELECT COALESCE(SUM(total_amount), 0)
            FROM expenses
            WHERE organization_id = :org
              AND deleted_at IS NULL
              AND expense_date >= :since
        """),
            {"org": org_id, "since": since_date},
        )
        expenses = float(expenses_row.scalar() or 0)
    except Exception:
        expenses = 0.0

    result["finance"] = {
        "income": income,
        "expenses": expenses,
        "profit": round(income - expenses, 2),
        "profit_margin": round((income - expenses) / max(income, 1) * 100, 1),
    }

    # ── Inventory KPIs ───────────────────────────────────────────────────────
    try:
        inv_row = await db.execute(
            text("""
            SELECT
                COUNT(DISTINCT p.id) as total_products,
                COALESCE(SUM(sl.quantity_on_hand * p.cost_price), 0) as stock_value,
                SUM(CASE WHEN sl.quantity_on_hand <= p.reorder_point AND p.reorder_point > 0 THEN 1 ELSE 0 END) as low_stock
            FROM stock_levels sl
            JOIN products p ON p.id = sl.product_id
            WHERE sl.organization_id = :org AND sl.deleted_at IS NULL
              AND p.deleted_at IS NULL
        """),
            {"org": org_id},
        )
        r = inv_row.fetchone()
        result["inventory"] = {
            "total_products": int(r[0] or 0),
            "stock_value": float(r[1] or 0),
            "low_stock_count": int(r[2] or 0),
        }
    except Exception:
        result["inventory"] = {"total_products": 0, "stock_value": 0.0, "low_stock_count": 0}

    # ── CRM KPIs ─────────────────────────────────────────────────────────────
    try:
        crm_row = await db.execute(
            text("""
            SELECT
                COUNT(*) as total_leads,
                COALESCE(SUM(value), 0) as pipeline_value,
                SUM(CASE WHEN status='won' AND actual_close_date >= :since THEN 1 ELSE 0 END) as won,
                SUM(CASE WHEN status NOT IN ('won','lost') THEN 1 ELSE 0 END) as active
            FROM leads
            WHERE organization_id = :org AND deleted_at IS NULL
        """),
            {"org": org_id, "since": since_date},
        )
        r = crm_row.fetchone()
        result["crm"] = {
            "total_leads": int(r[0] or 0),
            "pipeline_value": float(r[1] or 0),
            "won_this_period": int(r[2] or 0),
            "active_leads": int(r[3] or 0),
        }
    except Exception:
        result["crm"] = {"total_leads": 0, "pipeline_value": 0.0, "won_this_period": 0, "active_leads": 0}

    # ── HR KPIs ──────────────────────────────────────────────────────────────
    try:
        hr_row = await db.execute(
            text("""
            SELECT COUNT(*) as headcount
            FROM employees
            WHERE organization_id = :org AND deleted_at IS NULL
              AND status = 'active'
        """),
            {"org": org_id},
        )
        r = hr_row.fetchone()
        result["hr"] = {"headcount": int(r[0] or 0)}
    except Exception:
        result["hr"] = {"headcount": 0}

    # ── Assets ───────────────────────────────────────────────────────────────
    try:
        ast_row = await db.execute(
            text("""
            SELECT COUNT(*) as count, COALESCE(SUM(current_value), 0) as value
            FROM assets
            WHERE organization_id = :org AND deleted_at IS NULL AND status='active'
        """),
            {"org": org_id},
        )
        r = ast_row.fetchone()
        result["assets"] = {"count": int(r[0] or 0), "value": float(r[1] or 0)}
    except Exception:
        result["assets"] = {"count": 0, "value": 0.0}

    # ── Monthly Revenue Trend (last 12 months) ────────────────────────────────
    # Two simple GROUP BY queries then merge in Python
    _trend_rev: dict = {}
    _trend_exp: dict = {}
    try:
        _rr = await db.execute(
            text("""
            SELECT DATE_TRUNC('month', invoice_date) AS m,
                   COALESCE(SUM(total_amount), 0) AS revenue
            FROM invoices
            WHERE organization_id = :org AND deleted_at IS NULL
              AND invoice_date >= CURRENT_DATE - INTERVAL '365 days'
            GROUP BY m ORDER BY m
        """),
            {"org": org_id},
        )
        for row in _rr.fetchall():
            _trend_rev[row[0].date().replace(day=1)] = float(row[1])
    except Exception:
        pass
    try:
        _er = await db.execute(
            text("""
            SELECT DATE_TRUNC('month', expense_date) AS m,
                   COALESCE(SUM(total_amount), 0) AS expenses
            FROM expenses
            WHERE organization_id = :org AND deleted_at IS NULL
              AND expense_date >= CURRENT_DATE - INTERVAL '365 days'
            GROUP BY m ORDER BY m
        """),
            {"org": org_id},
        )
        for row in _er.fetchall():
            _trend_exp[row[0].date().replace(day=1)] = float(row[1])
    except Exception:
        pass
    # Build 12-month list in Python using dateutil-free calendar arithmetic
    from datetime import date as _date

    _today = _date.today()
    _monthly_trend = []
    for i in range(11, -1, -1):
        # calendar month i months ago
        year = _today.year - ((_today.month - 1 - i) // 12 + 1 if i >= _today.month else 0)
        month = (_today.month - i - 1) % 12 + 1
        year = _today.year + (_today.month - i - 1) // 12
        key = _date(year, month, 1)
        label = key.strftime("%b %Y")
        rev = _trend_rev.get(key, 0)
        exp = _trend_exp.get(key, 0)
        _monthly_trend.append({"month": label, "revenue": rev, "expenses": exp, "profit": round(rev - exp, 2)})
    result["monthly_trend"] = _monthly_trend

    # ── Top Products by Sales ─────────────────────────────────────────────────
    try:
        top_rows = await db.execute(
            text("""
            SELECT p.name, COALESCE(SUM(ii.quantity), 0) as qty, COALESCE(SUM(ii.line_total), 0) as revenue
            FROM invoice_items ii
            JOIN products p ON p.id = ii.product_id
            JOIN invoices inv ON inv.id = ii.invoice_id
            WHERE inv.organization_id = :org AND inv.deleted_at IS NULL
              AND inv.invoice_date >= :since
            GROUP BY p.id, p.name
            ORDER BY revenue DESC
            LIMIT 8
        """),
            {"org": org_id, "since": since_date},
        )
        result["top_products"] = [
            {"name": r[0], "qty": float(r[1]), "revenue": float(r[2])} for r in top_rows.fetchall()
        ]
    except Exception:
        result["top_products"] = []

    # ── Revenue by Customer (top 5) ───────────────────────────────────────────
    try:
        cust_rows = await db.execute(
            text("""
            SELECT c.name, COALESCE(SUM(inv.total_amount), 0) as revenue, COUNT(*) as orders
            FROM invoices inv
            JOIN customers c ON c.id = inv.customer_id
            WHERE inv.organization_id = :org AND inv.deleted_at IS NULL
              AND inv.invoice_date >= :since
              AND c.deleted_at IS NULL
            GROUP BY c.id, c.name
            ORDER BY revenue DESC
            LIMIT 5
        """),
            {"org": org_id, "since": since_date},
        )
        result["top_customers"] = [
            {"name": r[0], "revenue": float(r[1]), "orders": int(r[2])} for r in cust_rows.fetchall()
        ]
    except Exception:
        result["top_customers"] = []

    # ── Cash Flow (last 6 months) ─────────────────────────────────────────────
    _cf_inc: dict = {}
    _cf_exp: dict = {}
    try:
        _ci = await db.execute(
            text("""
            SELECT DATE_TRUNC('month', payment_date) AS m,
                   COALESCE(SUM(amount), 0) AS income
            FROM payments
            WHERE organization_id = :org AND deleted_at IS NULL
              AND payment_type = 'CUSTOMER_RECEIPT'
              AND payment_date >= CURRENT_DATE - INTERVAL '180 days'
            GROUP BY m ORDER BY m
        """),
            {"org": org_id},
        )
        for row in _ci.fetchall():
            _cf_inc[row[0].date().replace(day=1)] = float(row[1])
    except Exception:
        pass
    try:
        _ce = await db.execute(
            text("""
            SELECT DATE_TRUNC('month', expense_date) AS m,
                   COALESCE(SUM(total_amount), 0) AS expenses
            FROM expenses
            WHERE organization_id = :org AND deleted_at IS NULL
              AND expense_date >= CURRENT_DATE - INTERVAL '180 days'
            GROUP BY m ORDER BY m
        """),
            {"org": org_id},
        )
        for row in _ce.fetchall():
            _cf_exp[row[0].date().replace(day=1)] = float(row[1])
    except Exception:
        pass
    cash_flow = []
    for i in range(5, -1, -1):
        year = _today.year + (_today.month - i - 1) // 12
        month = (_today.month - i - 1) % 12 + 1
        key = _date(year, month, 1)
        inc = _cf_inc.get(key, 0)
        exp = _cf_exp.get(key, 0)
        cash_flow.append({"month": key.strftime("%b"), "income": inc, "expenses": exp, "net": round(inc - exp, 2)})
    result["cash_flow"] = cash_flow

    # ── Inventory Category Distribution ──────────────────────────────────────
    try:
        cat_rows = await db.execute(
            text("""
            SELECT c.name, COUNT(DISTINCT p.id) as count,
                   COALESCE(SUM(sl.quantity_on_hand * p.cost_price), 0) as value
            FROM stock_levels sl
            JOIN products p ON p.id = sl.product_id
            LEFT JOIN product_categories c ON c.id = p.category_id
            WHERE p.organization_id = :org AND p.deleted_at IS NULL
              AND sl.deleted_at IS NULL
            GROUP BY c.name
            ORDER BY value DESC
            LIMIT 6
        """),
            {"org": org_id},
        )
        result["inventory_by_category"] = [
            {"category": r[0] or "Uncategorized", "count": int(r[1]), "value": float(r[2])} for r in cat_rows.fetchall()
        ]
    except Exception:
        result["inventory_by_category"] = []

    # ── Open Payables / Receivables ───────────────────────────────────────────
    try:
        po_row = await db.execute(
            text("""
            SELECT COUNT(*), COALESCE(SUM(total_amount), 0)
            FROM purchase_orders
            WHERE organization_id = :org AND deleted_at IS NULL
              AND status NOT IN ('received', 'cancelled', 'invoiced')
        """),
            {"org": org_id},
        )
        r = po_row.fetchone()
        result["open_payables"] = {"count": int(r[0] or 0), "value": float(r[1] or 0)}
    except Exception:
        result["open_payables"] = {"count": 0, "value": 0.0}

    try:
        inv_ar_row = await db.execute(
            text("""
            SELECT COUNT(*), COALESCE(SUM(balance_due), 0)
            FROM invoices
            WHERE organization_id = :org AND is_deleted = false
              AND status::text NOT IN ('paid', 'cancelled')
        """),
            {"org": org_id},
        )
        r = inv_ar_row.fetchone()
        result["open_receivables"] = {"count": int(r[0] or 0), "value": float(r[1] or 0)}
    except Exception:
        result["open_receivables"] = {"count": 0, "value": 0.0}

    return result
