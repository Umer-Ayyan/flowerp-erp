from fastapi import APIRouter
from .products import router as products_router
from .warehouses import router as warehouses_router
from .stock import router as stock_router
from .picking import router as picking_router

router = APIRouter()
router.include_router(products_router, prefix="/products")
router.include_router(warehouses_router, prefix="/warehouses")
router.include_router(stock_router, prefix="/stock")
router.include_router(picking_router)

# Alias routes so frontend can call /inventory/adjustments and /inventory/transfers directly
from fastapi import Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.inventory.schemas.stock import StockAdjustmentCreate, StockTransferCreate
from app.modules.inventory.services.stock_service import StockService


@router.get("/adjustments")
async def list_adjustments_alias(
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


@router.post("/adjustments", status_code=201)
async def create_adjustment_alias(
    data: StockAdjustmentCreate,
    current_user: User = Depends(require_permissions(Permission.ADJUST_STOCK)),
    db: AsyncSession = Depends(get_db),
):
    service = StockService(db, current_user.organization_id)
    adjustment = await service.create_adjustment(data, current_user.id)
    return {"id": str(adjustment.id), "number": adjustment.number}


@router.get("/transfers")
async def list_transfers_alias(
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


@router.get("/uom")
async def list_uom(
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.modules.inventory.models.product import UnitOfMeasure

    result = await db.execute(
        select(UnitOfMeasure)
        .where(UnitOfMeasure.organization_id == current_user.organization_id, UnitOfMeasure.is_deleted == False)
        .order_by(UnitOfMeasure.name)
    )
    items = result.scalars().all()
    if not items:
        defaults = [
            ("Piece", "PCS", "count"),
            ("Kilogram", "KG", "weight"),
            ("Liter", "LTR", "volume"),
            ("Box", "BOX", "count"),
            ("Carton", "CTN", "count"),
        ]
        for name, abbr, cat in defaults:
            uom = UnitOfMeasure(
                organization_id=current_user.organization_id, name=name, abbreviation=abbr, category=cat
            )
            db.add(uom)
        await db.commit()
        result2 = await db.execute(
            select(UnitOfMeasure).where(UnitOfMeasure.organization_id == current_user.organization_id)
        )
        items = result2.scalars().all()
    return {"items": [{"id": str(i.id), "name": i.name, "abbreviation": i.abbreviation} for i in items]}


@router.post("/transfers", status_code=201)
async def create_transfer_alias(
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
