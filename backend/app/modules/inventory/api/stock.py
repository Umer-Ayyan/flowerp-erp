from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.inventory.services.stock_service import StockService
from app.modules.inventory.schemas.stock import (
    StockLevelResponse, StockAdjustmentCreate, StockMovementResponse,
)

router = APIRouter()


@router.get("/levels", response_model=list[StockLevelResponse])
async def get_stock_levels(
    warehouse_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = StockService(db, current_user.organization_id)
    levels = await service.list_stock_levels(warehouse_id)
    return [StockLevelResponse.model_validate(s) for s in levels]


@router.get("/levels/{product_id}/{warehouse_id}", response_model=StockLevelResponse)
async def get_product_stock(
    product_id: uuid.UUID,
    warehouse_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = StockService(db, current_user.organization_id)
    stock = await service.get_stock_level(product_id, warehouse_id)
    return StockLevelResponse.model_validate(stock)


@router.get("/movements", response_model=list[StockMovementResponse])
async def get_stock_movements(
    product_id: Optional[uuid.UUID] = None,
    warehouse_id: Optional[uuid.UUID] = None,
    limit: int = Query(100, le=500),
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = StockService(db, current_user.organization_id)
    movements = await service.get_stock_movements(product_id, warehouse_id, limit)
    return [StockMovementResponse.model_validate(m) for m in movements]


@router.post("/adjustments", status_code=201)
async def create_stock_adjustment(
    data: StockAdjustmentCreate,
    current_user: User = Depends(require_permissions(Permission.ADJUST_STOCK)),
    db: AsyncSession = Depends(get_db),
):
    service = StockService(db, current_user.organization_id)
    adjustment = await service.create_adjustment(data, current_user.id)
    return {"id": str(adjustment.id), "number": adjustment.number}
