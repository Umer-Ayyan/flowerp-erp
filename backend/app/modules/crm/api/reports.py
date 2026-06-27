from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.crm.models.crm import Lead, CRMActivity

router = APIRouter()


@router.get("/summary")
async def crm_summary(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    since = datetime.now(timezone.utc) - timedelta(days=days)

    # Total pipeline value (active leads)
    pipeline_val = await db.scalar(
        select(func.coalesce(func.sum(Lead.value), 0)).where(
            Lead.organization_id == org_id,
            Lead.deleted_at.is_(None),
            Lead.status.notin_(["won", "lost"]),
        )
    )
    # Won this period
    won = await db.execute(
        select(func.count(), func.coalesce(func.sum(Lead.value), 0)).where(
            Lead.organization_id == org_id,
            Lead.deleted_at.is_(None),
            Lead.status == "won",
            Lead.actual_close_date >= since.date(),
        )
    )
    won_count, won_value = won.one()

    # Lost this period
    lost_count = await db.scalar(
        select(func.count()).where(
            Lead.organization_id == org_id,
            Lead.deleted_at.is_(None),
            Lead.status == "lost",
            Lead.actual_close_date >= since.date(),
        )
    )

    # New leads this period
    new_leads = await db.scalar(
        select(func.count()).where(
            Lead.organization_id == org_id,
            Lead.deleted_at.is_(None),
            Lead.created_at >= since,
        )
    )

    # Win rate
    total_closed = (won_count or 0) + (lost_count or 0)
    win_rate = round((won_count or 0) / total_closed * 100, 1) if total_closed > 0 else 0

    # Leads by stage
    stage_rows = (
        await db.execute(
            select(Lead.pipeline_stage, Lead.status, func.count(), func.coalesce(func.sum(Lead.value), 0))
            .where(Lead.organization_id == org_id, Lead.deleted_at.is_(None), Lead.status.notin_(["won", "lost"]))
            .group_by(Lead.pipeline_stage, Lead.status)
            .order_by(Lead.pipeline_stage)
        )
    ).all()
    stage_names = ["New", "Contacted", "Qualified", "Proposal", "Negotiation", "Won"]
    by_stage = [
        {
            "stage": r[0],
            "stage_name": stage_names[r[0]] if r[0] < len(stage_names) else str(r[0]),
            "count": r[2],
            "value": float(r[3]),
        }
        for r in stage_rows
    ]

    # Leads by source
    source_rows = (
        await db.execute(
            select(Lead.source, func.count(), func.coalesce(func.sum(Lead.value), 0))
            .where(Lead.organization_id == org_id, Lead.deleted_at.is_(None))
            .group_by(Lead.source)
            .order_by(func.count().desc())
        )
    ).all()
    by_source = [{"source": r[0], "count": r[1], "value": float(r[2])} for r in source_rows]

    # Overdue activities
    overdue = await db.scalar(
        select(func.count()).where(
            CRMActivity.organization_id == org_id,
            CRMActivity.deleted_at.is_(None),
            CRMActivity.status == "pending",
            CRMActivity.due_date < datetime.now(timezone.utc),
        )
    )

    # Today's activities
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    today_activities = await db.scalar(
        select(func.count()).where(
            CRMActivity.organization_id == org_id,
            CRMActivity.deleted_at.is_(None),
            CRMActivity.status == "pending",
            CRMActivity.due_date >= today_start,
            CRMActivity.due_date < today_end,
        )
    )

    # Monthly trend (last 6 months)
    monthly = []
    for i in range(5, -1, -1):
        m_start = (datetime.now(timezone.utc).replace(day=1) - timedelta(days=i * 30)).replace(
            day=1, hour=0, minute=0, second=0, microsecond=0
        )
        m_end = (m_start + timedelta(days=32)).replace(day=1)
        cnt = await db.scalar(
            select(func.count()).where(
                Lead.organization_id == org_id,
                Lead.deleted_at.is_(None),
                Lead.created_at >= m_start,
                Lead.created_at < m_end,
            )
        )
        won_m = await db.scalar(
            select(func.coalesce(func.sum(Lead.value), 0)).where(
                Lead.organization_id == org_id,
                Lead.deleted_at.is_(None),
                Lead.status == "won",
                Lead.actual_close_date >= m_start.date(),
                Lead.actual_close_date < m_end.date(),
            )
        )
        monthly.append({"month": m_start.strftime("%b %Y"), "leads": cnt or 0, "won_value": float(won_m or 0)})

    return {
        "pipeline_value": float(pipeline_val or 0),
        "won_count": won_count or 0,
        "won_value": float(won_value or 0),
        "lost_count": lost_count or 0,
        "new_leads": new_leads or 0,
        "win_rate": win_rate,
        "overdue_activities": overdue or 0,
        "today_activities": today_activities or 0,
        "by_stage": by_stage,
        "by_source": by_source,
        "monthly_trend": monthly,
    }
