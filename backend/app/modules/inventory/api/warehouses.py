from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization
from app.modules.inventory.services.warehouse_service import WarehouseService
from app.modules.inventory.schemas.warehouse import WarehouseCreate, WarehouseUpdate, WarehouseResponse
from app.modules.inventory.models.warehouse import Warehouse

router = APIRouter()


@router.get("", response_model=list[WarehouseResponse])
async def list_warehouses(
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = WarehouseService(db, current_user.organization_id)
    return await service.list_warehouses()


@router.post("", response_model=WarehouseResponse, status_code=201)
async def create_warehouse(
    data: WarehouseCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_WAREHOUSES)),
    db: AsyncSession = Depends(get_db),
):
    # Enforce plan warehouse limit
    org_result = await db.execute(select(Organization).where(Organization.id == current_user.organization_id))
    org = org_result.scalar_one_or_none()
    if org:
        wh_count = (
            await db.execute(
                select(func.count(Warehouse.id)).where(
                    Warehouse.organization_id == current_user.organization_id,
                    Warehouse.is_deleted == False,
                )
            )
        ).scalar()
        if wh_count >= org.max_warehouses:
            raise HTTPException(
                status_code=403,
                detail=f"Warehouse limit reached ({org.max_warehouses} warehouses allowed on your {org.plan} plan). Upgrade to add more warehouses.",
            )

    service = WarehouseService(db, current_user.organization_id)
    return await service.create_warehouse(data)


@router.get("/{warehouse_id}", response_model=WarehouseResponse)
async def get_warehouse(
    warehouse_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = WarehouseService(db, current_user.organization_id)
    return await service.get_warehouse(warehouse_id)


@router.patch("/{warehouse_id}", response_model=WarehouseResponse)
async def update_warehouse(
    warehouse_id: uuid.UUID,
    data: WarehouseUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_WAREHOUSES)),
    db: AsyncSession = Depends(get_db),
):
    service = WarehouseService(db, current_user.organization_id)
    return await service.update_warehouse(warehouse_id, data)
