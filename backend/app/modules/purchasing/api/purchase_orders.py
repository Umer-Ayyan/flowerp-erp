from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.purchasing.services.po_service import PurchaseOrderService
from app.modules.purchasing.schemas.purchase_order import POCreate, POUpdate, POResponse, POListResponse
from app.modules.purchasing.models.purchase_order import POStatus
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_orders(
    params: PaginationParams = Depends(),
    status: Optional[POStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    result = await service.list(params, status)
    return {
        "items": [POListResponse.model_validate(o).model_dump() for o in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=POResponse, status_code=201)
async def create_order(
    data: POCreate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.create(data, current_user.id)
    return POResponse.model_validate(po)


@router.get("/{po_id}", response_model=POResponse)
async def get_order(
    po_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_PURCHASES)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.get(po_id)
    return POResponse.model_validate(po)


@router.patch("/{po_id}", response_model=POResponse)
async def update_order(
    po_id: uuid.UUID,
    data: POUpdate,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.update(po_id, data)
    return POResponse.model_validate(po)


@router.post("/{po_id}/submit")
async def submit_order(
    po_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.CREATE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.submit(po_id)
    return {"status": po.status, "number": po.number}


@router.post("/{po_id}/approve")
async def approve_order(
    po_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.approve(po_id, current_user.id)
    return {"status": po.status, "number": po.number}


@router.post("/{po_id}/cancel")
async def cancel_order(
    po_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_PO)),
    db: AsyncSession = Depends(get_db),
):
    service = PurchaseOrderService(db, current_user.organization_id)
    po = await service.cancel(po_id)
    return {"status": po.status}
