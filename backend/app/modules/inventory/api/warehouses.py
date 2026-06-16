from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.inventory.services.warehouse_service import WarehouseService
from app.modules.inventory.schemas.warehouse import WarehouseCreate, WarehouseUpdate, WarehouseResponse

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
