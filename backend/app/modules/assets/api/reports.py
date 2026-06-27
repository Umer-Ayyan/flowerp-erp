from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.assets.models.assets import Asset, AssetMaintenance, AssetDepreciation, AssetCategory

router = APIRouter()


@router.get("/summary")
async def asset_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id

    # Total assets & value
    stats = (
        await db.execute(
            select(
                func.count(),
                func.coalesce(func.sum(Asset.purchase_price), 0),
                func.coalesce(func.sum(Asset.current_value), 0),
                func.coalesce(func.sum(Asset.accumulated_depreciation), 0),
            ).where(Asset.organization_id == org_id, Asset.deleted_at.is_(None))
        )
    ).one()
    total_count, total_purchase, total_current, total_dep = stats

    # By status
    status_rows = (
        await db.execute(
            select(Asset.status, func.count(), func.coalesce(func.sum(Asset.current_value), 0))
            .where(Asset.organization_id == org_id, Asset.deleted_at.is_(None))
            .group_by(Asset.status)
        )
    ).all()
    by_status = [{"status": r[0], "count": r[1], "value": float(r[2])} for r in status_rows]

    # By category
    cat_rows = (
        await db.execute(
            select(AssetCategory.name, func.count(Asset.id), func.coalesce(func.sum(Asset.current_value), 0))
            .join(Asset, Asset.category_id == AssetCategory.id, isouter=True)
            .where(Asset.organization_id == org_id, Asset.deleted_at.is_(None), AssetCategory.deleted_at.is_(None))
            .group_by(AssetCategory.name)
            .order_by(func.count(Asset.id).desc())
        )
    ).all()
    by_category = [{"category": r[0], "count": r[1], "value": float(r[2])} for r in cat_rows]

    # Upcoming maintenance (next 30 days)
    upcoming_cutoff = datetime.now(timezone.utc).date() + timedelta(days=30)
    upcoming_maint = await db.scalar(
        select(func.count()).where(
            AssetMaintenance.organization_id == org_id,
            AssetMaintenance.deleted_at.is_(None),
            AssetMaintenance.status == "pending",
            AssetMaintenance.scheduled_date <= upcoming_cutoff,
        )
    )
    overdue_maint = await db.scalar(
        select(func.count()).where(
            AssetMaintenance.organization_id == org_id,
            AssetMaintenance.deleted_at.is_(None),
            AssetMaintenance.status == "pending",
            AssetMaintenance.scheduled_date < datetime.now(timezone.utc).date(),
        )
    )

    # Warranty expiring (next 60 days)
    warranty_cutoff = datetime.now(timezone.utc).date() + timedelta(days=60)
    warranty_expiring = await db.scalar(
        select(func.count()).where(
            Asset.organization_id == org_id,
            Asset.deleted_at.is_(None),
            Asset.warranty_expiry.isnot(None),
            Asset.warranty_expiry <= warranty_cutoff,
            Asset.warranty_expiry >= datetime.now(timezone.utc).date(),
        )
    )

    # Monthly depreciation trend (last 6 months)
    monthly_dep = []
    for i in range(5, -1, -1):
        d = datetime.now(timezone.utc) - timedelta(days=i * 30)
        yr, mo = d.year, d.month
        total = await db.scalar(
            select(func.coalesce(func.sum(AssetDepreciation.depreciation_amount), 0)).where(
                AssetDepreciation.organization_id == org_id,
                AssetDepreciation.period_year == yr,
                AssetDepreciation.period_month == mo,
            )
        )
        monthly_dep.append({"month": d.strftime("%b %Y"), "depreciation": float(total or 0)})

    return {
        "total_assets": total_count or 0,
        "total_purchase_value": float(total_purchase or 0),
        "total_current_value": float(total_current or 0),
        "total_depreciation": float(total_dep or 0),
        "depreciation_percent": round(float(total_dep or 0) / float(total_purchase or 1) * 100, 1),
        "by_status": by_status,
        "by_category": by_category,
        "upcoming_maintenance": upcoming_maint or 0,
        "overdue_maintenance": overdue_maint or 0,
        "warranty_expiring_soon": warranty_expiring or 0,
        "monthly_depreciation": monthly_dep,
    }
