from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import uuid
from datetime import datetime, date

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.assets.models.assets import Asset, AssetDepreciation, AssetCategory, DepreciationMethod

router = APIRouter()


def _dep_dict(d: AssetDepreciation) -> dict:
    return {
        "id": str(d.id),
        "asset_id": str(d.asset_id),
        "period_year": d.period_year,
        "period_month": d.period_month,
        "depreciation_amount": d.depreciation_amount,
        "book_value_before": d.book_value_before,
        "book_value_after": d.book_value_after,
        "depreciation_date": d.depreciation_date.isoformat(),
        "notes": d.notes,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


@router.get("/asset/{asset_id}")
async def get_asset_depreciation(
    asset_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    a = await db.get(Asset, uuid.UUID(asset_id))
    if not a or a.organization_id != current_user.organization_id:
        raise HTTPException(404)
    rows = (
        (
            await db.execute(
                select(AssetDepreciation)
                .where(AssetDepreciation.asset_id == a.id)
                .order_by(AssetDepreciation.period_year, AssetDepreciation.period_month)
            )
        )
        .scalars()
        .all()
    )
    return {
        "asset_id": asset_id,
        "purchase_price": a.purchase_price,
        "current_value": a.current_value,
        "accumulated_depreciation": a.accumulated_depreciation,
        "entries": [_dep_dict(d) for d in rows],
    }


@router.post("/run")
async def run_depreciation(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Run monthly depreciation for all active assets (or specific ones)."""
    org_id = current_user.organization_id
    period_year = data.get("year", datetime.now().year)
    period_month = data.get("month", datetime.now().month)
    asset_ids = data.get("asset_ids")  # optional list of specific asset IDs

    q = select(Asset).where(
        Asset.organization_id == org_id,
        Asset.deleted_at.is_(None),
        Asset.status == "active",
        Asset.current_value > 0,
    )
    if asset_ids:
        q = q.where(Asset.id.in_([uuid.UUID(i) for i in asset_ids]))

    assets = (await db.execute(q)).scalars().all()

    # Load categories
    cat_ids = list({a.category_id for a in assets if a.category_id})
    cats = {}
    if cat_ids:
        cat_rows = (await db.execute(select(AssetCategory).where(AssetCategory.id.in_(cat_ids)))).scalars().all()
        cats = {c.id: c for c in cat_rows}

    processed = []
    skipped = []

    for asset in assets:
        # Check if already processed this period
        existing = await db.scalar(
            select(func.count()).where(
                AssetDepreciation.asset_id == asset.id,
                AssetDepreciation.period_year == period_year,
                AssetDepreciation.period_month == period_month,
            )
        )
        if existing:
            skipped.append(asset.asset_code)
            continue

        cat = cats.get(asset.category_id) if asset.category_id else None
        method = cat.depreciation_method if cat else DepreciationMethod.STRAIGHT_LINE
        useful_life = cat.useful_life_years if cat else 5
        salvage_pct = cat.salvage_percent if cat else 10.0
        dep_rate = cat.depreciation_rate if cat else 20.0

        book_before = asset.current_value
        salvage_value = asset.purchase_price * salvage_pct / 100

        if method == DepreciationMethod.NONE:
            continue
        elif method == DepreciationMethod.STRAIGHT_LINE:
            monthly_dep = (asset.purchase_price - salvage_value) / (useful_life * 12)
        else:  # REDUCING_BALANCE
            monthly_dep = book_before * (dep_rate / 100) / 12

        monthly_dep = round(monthly_dep, 2)
        book_after = max(salvage_value, round(book_before - monthly_dep, 2))
        actual_dep = round(book_before - book_after, 2)

        if actual_dep <= 0:
            skipped.append(asset.asset_code)
            continue

        entry = AssetDepreciation(
            organization_id=org_id,
            asset_id=asset.id,
            period_year=period_year,
            period_month=period_month,
            depreciation_amount=actual_dep,
            book_value_before=book_before,
            book_value_after=book_after,
            depreciation_date=date(period_year, period_month, 1),
        )
        db.add(entry)

        asset.current_value = book_after
        asset.accumulated_depreciation = round(asset.accumulated_depreciation + actual_dep, 2)
        asset.last_depreciation_date = date(period_year, period_month, 1)

        processed.append(
            {"asset_code": asset.asset_code, "name": asset.name, "depreciation": actual_dep, "book_value": book_after}
        )

    await db.commit()
    return {
        "period": f"{period_year}-{period_month:02d}",
        "processed": len(processed),
        "skipped": len(skipped),
        "details": processed,
    }
