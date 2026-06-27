from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timedelta, timezone

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.manufacturing.models.manufacturing import (
    WorkOrder,
    WorkOrderStatus,
    ManufacturingQualityCheck as QualityCheck,
)

router = APIRouter()


@router.get("/summary")
async def manufacturing_summary(
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    since = datetime.now(timezone.utc) - timedelta(days=days)

    # Work order counts by status
    wo_q = await db.execute(
        select(WorkOrder.status, func.count().label("cnt"))
        .where(WorkOrder.organization_id == org_id, WorkOrder.is_deleted == False)
        .group_by(WorkOrder.status)
    )
    wo_by_status = {row.status: row.cnt for row in wo_q}

    # WOs in period
    wo_period = await db.execute(
        select(
            func.count().label("total"),
            func.sum(WorkOrder.planned_qty).label("planned"),
            func.sum(WorkOrder.produced_qty).label("produced"),
            func.sum(WorkOrder.rejected_qty).label("rejected"),
            func.sum(
                WorkOrder.total_material_cost + WorkOrder.machine_cost + WorkOrder.labour_cost + WorkOrder.overhead_cost
            ).label("total_cost"),
        ).where(
            WorkOrder.organization_id == org_id,
            WorkOrder.is_deleted == False,
            WorkOrder.created_at >= since,
        )
    )
    row = wo_period.first()

    # QC stats
    qc_q = await db.execute(
        select(
            QualityCheck.status,
            func.count().label("cnt"),
            func.sum(QualityCheck.checked_qty).label("checked"),
            func.sum(QualityCheck.passed_qty).label("passed"),
            func.sum(QualityCheck.failed_qty).label("failed"),
        )
        .where(QualityCheck.organization_id == org_id, QualityCheck.is_deleted == False)
        .group_by(QualityCheck.status)
    )
    qc_by_status = {}
    total_checked = total_passed = total_failed = 0
    for r in qc_q:
        qc_by_status[r.status] = r.cnt
        total_checked += float(r.checked or 0)
        total_passed += float(r.passed or 0)
        total_failed += float(r.failed or 0)

    pass_rate = round((total_passed / total_checked * 100), 1) if total_checked > 0 else 0

    # Top products by production volume (completed WOs)
    top_products_q = await db.execute(
        select(
            WorkOrder.product_name,
            func.sum(WorkOrder.produced_qty).label("produced"),
            func.count().label("wo_count"),
            func.sum(
                WorkOrder.total_material_cost + WorkOrder.machine_cost + WorkOrder.labour_cost + WorkOrder.overhead_cost
            ).label("total_cost"),
        )
        .where(
            WorkOrder.organization_id == org_id,
            WorkOrder.is_deleted == False,
            WorkOrder.status == WorkOrderStatus.COMPLETED,
        )
        .group_by(WorkOrder.product_name)
        .order_by(func.sum(WorkOrder.produced_qty).desc())
        .limit(10)
    )
    top_products = [
        {
            "product_name": r.product_name,
            "produced": float(r.produced or 0),
            "wo_count": r.wo_count,
            "total_cost": float(r.total_cost or 0),
            "cost_per_unit": round(float(r.total_cost or 0) / float(r.produced or 1), 2),
        }
        for r in top_products_q
    ]

    # Monthly production trend (last 6 months)
    trend_q = await db.execute(
        select(
            func.date_trunc("month", WorkOrder.created_at).label("month"),
            func.count().label("wo_count"),
            func.sum(WorkOrder.produced_qty).label("produced"),
            func.sum(
                WorkOrder.total_material_cost + WorkOrder.machine_cost + WorkOrder.labour_cost + WorkOrder.overhead_cost
            ).label("cost"),
        )
        .where(
            WorkOrder.organization_id == org_id,
            WorkOrder.is_deleted == False,
            WorkOrder.created_at >= datetime.now(timezone.utc) - timedelta(days=180),
        )
        .group_by(func.date_trunc("month", WorkOrder.created_at))
        .order_by(func.date_trunc("month", WorkOrder.created_at))
    )
    trend = [
        {
            "month": r.month.strftime("%Y-%m") if r.month else None,
            "wo_count": r.wo_count,
            "produced": float(r.produced or 0),
            "cost": float(r.cost or 0),
        }
        for r in trend_q
    ]

    return {
        "period_days": days,
        "work_orders": {
            "by_status": wo_by_status,
            "period_total": row.total or 0,
            "period_planned_qty": float(row.planned or 0),
            "period_produced_qty": float(row.produced or 0),
            "period_rejected_qty": float(row.rejected or 0),
            "period_total_cost": float(row.total_cost or 0),
        },
        "quality": {
            "by_status": qc_by_status,
            "total_checked": total_checked,
            "total_passed": total_passed,
            "total_failed": total_failed,
            "pass_rate": pass_rate,
        },
        "top_products": top_products,
        "monthly_trend": trend,
    }


@router.get("/cost-analysis")
async def cost_analysis(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id

    # Cost breakdown per completed WO
    wos_q = await db.execute(
        select(WorkOrder)
        .where(
            WorkOrder.organization_id == org_id,
            WorkOrder.is_deleted == False,
            WorkOrder.status == WorkOrderStatus.COMPLETED,
        )
        .order_by(WorkOrder.actual_end.desc())
        .limit(50)
    )
    wos = wos_q.scalars().all()
    for wo in wos:
        await db.refresh(wo, ["material_lines"])

    result = []
    for wo in wos:
        mat_cost = sum(float(m.consumed_qty or m.required_qty) * float(m.unit_cost or 0) for m in wo.material_lines)
        total = mat_cost + float(wo.machine_cost or 0) + float(wo.labour_cost or 0) + float(wo.overhead_cost or 0)
        produced = float(wo.produced_qty or 0)
        result.append(
            {
                "wo_no": wo.wo_no,
                "product_name": wo.product_name,
                "produced_qty": produced,
                "unit": wo.unit,
                "material_cost": round(mat_cost, 2),
                "machine_cost": round(float(wo.machine_cost or 0), 2),
                "labour_cost": round(float(wo.labour_cost or 0), 2),
                "overhead_cost": round(float(wo.overhead_cost or 0), 2),
                "total_cost": round(total, 2),
                "cost_per_unit": round(total / produced, 2) if produced > 0 else 0,
                "completed_at": wo.actual_end.isoformat() if wo.actual_end else None,
            }
        )

    return result
