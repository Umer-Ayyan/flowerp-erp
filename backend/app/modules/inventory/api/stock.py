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
    StockLevelResponse,
    StockAdjustmentCreate,
    StockMovementResponse,
    StockTransferCreate,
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
    return [
        {
            "id": str(s.id),
            "product_id": str(s.product_id),
            "product_name": s.product.name if s.product else None,
            "product_sku": s.product.sku if s.product else None,
            "warehouse_id": str(s.warehouse_id),
            "warehouse_name": s.warehouse.name if s.warehouse else None,
            "quantity_on_hand": float(s.quantity_on_hand),
            "quantity_reserved": float(s.quantity_reserved),
            "quantity_incoming": float(s.quantity_incoming),
            "quantity_available": float(s.quantity_on_hand) - float(s.quantity_reserved),
            "average_cost": float(s.average_cost),
            "updated_at": s.updated_at.isoformat() if s.updated_at else None,
        }
        for s in levels
    ]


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


@router.get("/adjustments")
async def list_adjustments(
    limit: int = Query(50, le=200),
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.modules.inventory.models.stock import StockAdjustment

    result = await db.execute(
        select(StockAdjustment)
        .where(StockAdjustment.organization_id == current_user.organization_id)
        .order_by(StockAdjustment.created_at.desc())
        .limit(limit)
    )
    items = result.scalars().all()
    return {
        "items": [
            {
                "id": str(i.id),
                "number": i.number,
                "adjustment_date": str(i.adjustment_date),
                "reason": i.reason,
                "notes": i.notes,
                "status": i.status,
            }
            for i in items
        ],
        "total": len(items),
    }


@router.get("/transfers")
async def list_transfers(
    limit: int = Query(50, le=200),
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.modules.inventory.models.stock import StockTransfer

    result = await db.execute(
        select(StockTransfer)
        .where(StockTransfer.organization_id == current_user.organization_id)
        .order_by(StockTransfer.created_at.desc())
        .limit(limit)
    )
    items = result.scalars().all()
    return {
        "items": [
            {
                "id": str(i.id),
                "number": i.number,
                "from_warehouse_id": str(i.from_warehouse_id),
                "to_warehouse_id": str(i.to_warehouse_id),
                "status": i.status,
                "notes": i.notes,
                "created_at": str(i.created_at),
            }
            for i in items
        ],
        "total": len(items),
    }


@router.post("/transfers", status_code=201)
async def create_stock_transfer(
    data: StockTransferCreate,
    current_user: User = Depends(require_permissions(Permission.ADJUST_STOCK)),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.inventory.models.stock import StockTransfer, StockTransferItem, TransferStatus
    from sqlalchemy import func, select

    result = await db.execute(
        select(func.count())
        .select_from(StockTransfer)
        .where(StockTransfer.organization_id == current_user.organization_id)
    )
    count = result.scalar() or 0
    transfer = StockTransfer(
        organization_id=current_user.organization_id,
        number=f"TRF-{count + 1:04d}",
        from_warehouse_id=data.from_warehouse_id,
        to_warehouse_id=data.to_warehouse_id,
        notes=data.notes,
        status=TransferStatus.DRAFT,
        created_by=current_user.id,
    )
    db.add(transfer)
    await db.flush()
    for item in data.items:
        db.add(
            StockTransferItem(
                organization_id=current_user.organization_id,
                transfer_id=transfer.id,
                product_id=item.product_id,
                quantity_requested=item.quantity_requested,
            )
        )
    await db.commit()
    await db.refresh(transfer)
    return {"id": str(transfer.id), "number": transfer.number}
