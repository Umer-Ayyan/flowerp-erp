from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid
from datetime import datetime, timezone

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.assets.models.assets import AssetCategory

router = APIRouter()


def _cat_dict(c: AssetCategory) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "description": c.description,
        "depreciation_method": c.depreciation_method,
        "useful_life_years": c.useful_life_years,
        "salvage_percent": c.salvage_percent,
        "depreciation_rate": c.depreciation_rate,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.get("")
async def list_categories(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = (
        (
            await db.execute(
                select(AssetCategory)
                .where(
                    AssetCategory.organization_id == current_user.organization_id,
                    AssetCategory.deleted_at.is_(None),
                )
                .order_by(AssetCategory.name)
            )
        )
        .scalars()
        .all()
    )
    return [_cat_dict(c) for c in rows]


@router.post("")
async def create_category(
    data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    allowed = [
        "name",
        "description",
        "depreciation_method",
        "useful_life_years",
        "salvage_percent",
        "depreciation_rate",
    ]
    c = AssetCategory(organization_id=current_user.organization_id, **{k: v for k, v in data.items() if k in allowed})
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _cat_dict(c)


@router.put("/{cat_id}")
async def update_category(
    cat_id: str, data: dict, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(AssetCategory, uuid.UUID(cat_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404, "Category not found")
    for k, v in data.items():
        if hasattr(c, k) and k not in ("id", "organization_id"):
            setattr(c, k, v)
    await db.commit()
    return _cat_dict(c)


@router.delete("/{cat_id}")
async def delete_category(
    cat_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    c = await db.get(AssetCategory, uuid.UUID(cat_id))
    if not c or c.organization_id != current_user.organization_id or c.deleted_at:
        raise HTTPException(404)
    c.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Deleted"}
