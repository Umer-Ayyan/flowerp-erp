from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.services.models.services import JobCard, ServiceContract

router = APIRouter()


@router.get("/summary")
async def services_summary(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    since = datetime.now(timezone.utc) - timedelta(days=days)

    # Job stats
    job_stats = (
        await db.execute(
            select(func.count(), func.coalesce(func.sum(JobCard.total_amount), 0)).where(
                JobCard.organization_id == org_id, JobCard.deleted_at.is_(None), JobCard.created_at >= since
            )
        )
    ).one()
    total_jobs, total_revenue = job_stats

    completed = await db.scalar(
        select(func.count()).where(
            JobCard.organization_id == org_id,
            JobCard.deleted_at.is_(None),
            JobCard.status == "completed",
            JobCard.created_at >= since,
        )
    )
    open_jobs = await db.scalar(
        select(func.count()).where(
            JobCard.organization_id == org_id,
            JobCard.deleted_at.is_(None),
            JobCard.status.in_(["open", "assigned", "in_progress"]),
        )
    )

    # By status
    status_rows = (
        await db.execute(
            select(JobCard.status, func.count())
            .where(JobCard.organization_id == org_id, JobCard.deleted_at.is_(None))
            .group_by(JobCard.status)
        )
    ).all()
    by_status = [{"status": r[0], "count": r[1]} for r in status_rows]

    # By priority
    priority_rows = (
        await db.execute(
            select(JobCard.priority, func.count())
            .where(
                JobCard.organization_id == org_id,
                JobCard.deleted_at.is_(None),
                JobCard.status.in_(["open", "assigned", "in_progress"]),
            )
            .group_by(JobCard.priority)
        )
    ).all()
    by_priority = [{"priority": r[0], "count": r[1]} for r in priority_rows]

    # Avg rating
    avg_rating = await db.scalar(
        select(func.avg(JobCard.customer_rating)).where(
            JobCard.organization_id == org_id,
            JobCard.deleted_at.is_(None),
            JobCard.customer_rating.isnot(None),
            JobCard.created_at >= since,
        )
    )

    # Active contracts
    today = datetime.now(timezone.utc).date()
    active_contracts = await db.scalar(
        select(func.count()).where(
            ServiceContract.organization_id == org_id,
            ServiceContract.deleted_at.is_(None),
            ServiceContract.status == "active",
        )
    )
    expiring_contracts = await db.scalar(
        select(func.count()).where(
            ServiceContract.organization_id == org_id,
            ServiceContract.deleted_at.is_(None),
            ServiceContract.status == "active",
            ServiceContract.end_date <= today + timedelta(days=30),
        )
    )
    contract_value = await db.scalar(
        select(func.coalesce(func.sum(ServiceContract.value), 0)).where(
            ServiceContract.organization_id == org_id,
            ServiceContract.deleted_at.is_(None),
            ServiceContract.status == "active",
        )
    )

    # Monthly job trend (last 6 months)
    monthly = []
    for i in range(5, -1, -1):
        d = datetime.now(timezone.utc) - timedelta(days=i * 30)
        m_start = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        m_end = (m_start + timedelta(days=32)).replace(day=1)
        cnt = await db.scalar(
            select(func.count()).where(
                JobCard.organization_id == org_id,
                JobCard.deleted_at.is_(None),
                JobCard.created_at >= m_start,
                JobCard.created_at < m_end,
            )
        )
        rev = await db.scalar(
            select(func.coalesce(func.sum(JobCard.total_amount), 0)).where(
                JobCard.organization_id == org_id,
                JobCard.deleted_at.is_(None),
                JobCard.status == "completed",
                JobCard.completed_at >= m_start,
                JobCard.completed_at < m_end,
            )
        )
        monthly.append({"month": d.strftime("%b %Y"), "jobs": cnt or 0, "revenue": float(rev or 0)})

    return {
        "total_jobs": total_jobs or 0,
        "total_revenue": float(total_revenue or 0),
        "completed_jobs": completed or 0,
        "open_jobs": open_jobs or 0,
        "avg_rating": round(float(avg_rating or 0), 1),
        "active_contracts": active_contracts or 0,
        "expiring_contracts": expiring_contracts or 0,
        "contract_value": float(contract_value or 0),
        "by_status": by_status,
        "by_priority": by_priority,
        "monthly_trend": monthly,
    }
