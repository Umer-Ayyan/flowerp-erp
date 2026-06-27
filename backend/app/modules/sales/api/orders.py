from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select as sa_select
from sqlalchemy.orm import selectinload
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.sales.services.order_service import SalesOrderService
from app.modules.sales.schemas.order import SOCreate, SOUpdate, SOResponse
from app.modules.sales.models.order import SalesOrder, SalesOrderStatus
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("")
async def list_orders(
    params: PaginationParams = Depends(),
    status: Optional[SalesOrderStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_SALES)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    result = await service.list(params, status)
    ids = [o.id for o in result.items]
    rows = await db.execute(
        sa_select(SalesOrder)
        .options(selectinload(SalesOrder.customer))
        .where(SalesOrder.id.in_(ids))
        .order_by(SalesOrder.created_at.desc())
    )
    orders_map = {o.id: o for o in rows.scalars().all()}
    items = []
    for o in result.items:
        obj = orders_map.get(o.id, o)
        items.append(
            {
                "id": str(obj.id),
                "order_number": obj.number,
                "customer_id": str(obj.customer_id),
                "customer_name": obj.customer.name if obj.customer else None,
                "status": obj.status,
                "order_date": str(obj.order_date),
                "total_amount": float(obj.total_amount or 0),
                "created_at": obj.created_at.isoformat() if obj.created_at else None,
            }
        )
    return {"items": items, "total": result.total, "page": result.page, "pages": result.total_pages}


@router.post("", response_model=SOResponse, status_code=201)
async def create_order(
    data: SOCreate,
    current_user: User = Depends(require_permissions(Permission.CREATE_ORDER)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.create(data, current_user.id)
    return SOResponse.model_validate(order)


@router.get("/{order_id}", response_model=SOResponse)
async def get_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_SALES)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.get(order_id)
    return SOResponse.model_validate(order)


@router.patch("/{order_id}", response_model=SOResponse)
async def update_order(
    order_id: uuid.UUID,
    data: SOUpdate,
    current_user: User = Depends(require_permissions(Permission.CREATE_ORDER)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.update(order_id, data)
    return SOResponse.model_validate(order)


@router.post("/{order_id}/confirm")
async def confirm_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.CREATE_ORDER)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.confirm(order_id)
    return {"status": order.status, "number": order.number}


@router.post("/{order_id}/approve")
async def approve_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_ORDER)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.approve(order_id, current_user.id)
    return {"status": order.status, "number": order.number}


@router.post("/{order_id}/start-picking")
async def start_picking(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.start_picking(order_id)
    return {"status": order.status}


@router.post("/{order_id}/complete-picking")
async def complete_picking(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_INVENTORY)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.complete_picking(order_id)
    return {"status": order.status}


@router.post("/{order_id}/dispatch")
async def dispatch_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_DELIVERY)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.dispatch(order_id, current_user.id)
    return {"status": order.status, "number": order.number}


@router.post("/{order_id}/deliver")
async def mark_delivered(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_DELIVERY)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.mark_delivered(order_id)
    return {"status": order.status}


@router.post("/{order_id}/cancel")
async def cancel_order(
    order_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.APPROVE_ORDER)),
    db: AsyncSession = Depends(get_db),
):
    service = SalesOrderService(db, current_user.organization_id)
    order = await service.cancel(order_id)
    return {"status": order.status}
