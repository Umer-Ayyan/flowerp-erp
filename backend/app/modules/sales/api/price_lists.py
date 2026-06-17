from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.sales.models.pricelist import PriceList
from app.modules.sales.schemas.pricelist import PriceListCreate, PriceListResponse

router = APIRouter()


@router.get("")
async def list_price_lists(
    limit: int = Query(50, le=200),
    current_user: User = Depends(require_permissions(Permission.VIEW_PRICING)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PriceList)
        .where(PriceList.organization_id == current_user.organization_id)
        .limit(limit)
    )
    items = result.scalars().all()
    return {"items": [PriceListResponse.model_validate(i) for i in items], "total": len(items)}


@router.post("", status_code=201)
async def create_price_list(
    data: PriceListCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRICING)),
    db: AsyncSession = Depends(get_db),
):
    pl = PriceList(
        organization_id=current_user.organization_id,
        name=data.name,
        description=data.description,
        currency=data.currency,
        is_default=data.is_default,
        valid_from=data.valid_from,
        valid_to=data.valid_to,
        is_active=True,
    )
    db.add(pl)
    await db.commit()
    await db.refresh(pl)
    return PriceListResponse.model_validate(pl)


@router.put("/{pl_id}")
async def update_price_list(
    pl_id: uuid.UUID,
    data: PriceListCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRICING)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PriceList).where(PriceList.id == pl_id, PriceList.organization_id == current_user.organization_id)
    )
    pl = result.scalar_one_or_none()
    if not pl:
        raise HTTPException(status_code=404, detail="Price list not found")
    for field, value in data.model_dump(exclude={"items"}).items():
        setattr(pl, field, value)
    await db.commit()
    await db.refresh(pl)
    return PriceListResponse.model_validate(pl)


@router.delete("/{pl_id}", status_code=204)
async def delete_price_list(
    pl_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PRICING)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PriceList).where(PriceList.id == pl_id, PriceList.organization_id == current_user.organization_id)
    )
    pl = result.scalar_one_or_none()
    if pl:
        await db.delete(pl)
        await db.commit()
