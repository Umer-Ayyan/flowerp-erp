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
            FROM sales_orders
            WHERE organization_id = :org
              AND deleted_at IS NULL
              AND order_date >= :since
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
        fin_row = await db.execute(
            text("""
            SELECT
                COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0) as income,
                COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) as expenses
            FROM transactions
            WHERE organization_id = :org
              AND deleted_at IS NULL
              AND transaction_date >= :since
        """),
            {"org": org_id, "since": since_date},
        )
        r = fin_row.fetchone()
        income = float(r[0] or 0)
        expenses = float(r[1] or 0)
        result["finance"] = {
            "income": income,
            "expenses": expenses,
            "profit": round(income - expenses, 2),
            "profit_margin": round((income - expenses) / max(income, 1) * 100, 1),
        }
    except Exception:
        result["finance"] = {"income": 0.0, "expenses": 0.0, "profit": 0.0, "profit_margin": 0.0}

    # ── Inventory KPIs ───────────────────────────────────────────────────────
    try:
        inv_row = await db.execute(
            text("""
            SELECT
                COUNT(*) as total_products,
                COALESCE(SUM(quantity * unit_cost), 0) as stock_value,
                SUM(CASE WHEN quantity <= reorder_level AND reorder_level > 0 THEN 1 ELSE 0 END) as low_stock
            FROM products
            WHERE organization_id = :org AND deleted_at IS NULL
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
    monthly_revenue = []
    for i in range(11, -1, -1):
        d = datetime.now(timezone.utc) - timedelta(days=i * 30)
        m_start = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        m_end = (m_start + timedelta(days=32)).replace(day=1)
        try:
            rev = await db.scalar(
                text("""
                SELECT COALESCE(SUM(total_amount), 0)
                FROM sales_orders
                WHERE organization_id = :org AND deleted_at IS NULL
                  AND order_date >= :s AND order_date < :e
            """),
                {"org": org_id, "s": m_start.date(), "e": m_end.date()},
            )
            exp = await db.scalar(
                text("""
                SELECT COALESCE(SUM(amount), 0)
                FROM transactions
                WHERE organization_id = :org AND deleted_at IS NULL AND type='expense'
                  AND transaction_date >= :s AND transaction_date < :e
            """),
                {"org": org_id, "s": m_start.date(), "e": m_end.date()},
            )
        except Exception:
            rev, exp = 0, 0
        monthly_revenue.append(
            {
                "month": m_start.strftime("%b %Y"),
                "revenue": float(rev or 0),
                "expenses": float(exp or 0),
                "profit": float((rev or 0) - (exp or 0)),
            }
        )
    result["monthly_trend"] = monthly_revenue

    # ── Top Products by Sales ─────────────────────────────────────────────────
    try:
        top_rows = await db.execute(
            text("""
            SELECT p.name, COALESCE(SUM(soi.qty), 0) as qty, COALESCE(SUM(soi.line_total), 0) as revenue
            FROM sales_order_items soi
            JOIN products p ON p.id = soi.product_id
            JOIN sales_orders so ON so.id = soi.order_id
            WHERE so.organization_id = :org AND so.deleted_at IS NULL
              AND so.order_date >= :since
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
            SELECT customer_name, COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orders
            FROM sales_orders
            WHERE organization_id = :org AND deleted_at IS NULL
              AND order_date >= :since AND customer_name IS NOT NULL
            GROUP BY customer_name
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
    cash_flow = []
    for i in range(5, -1, -1):
        d = datetime.now(timezone.utc) - timedelta(days=i * 30)
        m_start = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        m_end = (m_start + timedelta(days=32)).replace(day=1)
        try:
            fin_m = await db.execute(
                text("""
                SELECT
                    COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
                    COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0)
                FROM transactions
                WHERE organization_id = :org AND deleted_at IS NULL
                  AND transaction_date >= :s AND transaction_date < :e
            """),
                {"org": org_id, "s": m_start.date(), "e": m_end.date()},
            )
            row = fin_m.fetchone()
            inc, exp = float(row[0] or 0), float(row[1] or 0)
        except Exception:
            inc, exp = 0, 0
        cash_flow.append(
            {
                "month": m_start.strftime("%b"),
                "income": inc,
                "expenses": exp,
                "net": round(inc - exp, 2),
            }
        )
    result["cash_flow"] = cash_flow

    # ── Inventory Category Distribution ──────────────────────────────────────
    try:
        cat_rows = await db.execute(
            text("""
            SELECT c.name, COUNT(p.id) as count, COALESCE(SUM(p.quantity * p.unit_cost), 0) as value
            FROM products p
            LEFT JOIN product_categories c ON c.id = p.category_id
            WHERE p.organization_id = :org AND p.deleted_at IS NULL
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
              AND status NOT IN ('received', 'cancelled')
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
            SELECT COUNT(*), COALESCE(SUM(total_amount - paid_amount), 0)
            FROM invoices
            WHERE organization_id = :org AND deleted_at IS NULL
              AND status NOT IN ('paid', 'cancelled')
        """),
            {"org": org_id},
        )
        r = inv_ar_row.fetchone()
        result["open_receivables"] = {"count": int(r[0] or 0), "value": float(r[1] or 0)}
    except Exception:
        result["open_receivables"] = {"count": 0, "value": 0.0}

    return result
