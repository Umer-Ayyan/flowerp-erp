from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.distribution.models.route import DeliveryOrder, DeliveryOrderItem, DeliveryStatus
from app.shared.utils.numbering import generate_number

router = APIRouter()


class DeliveryOrderCreate(BaseModel):
    route_id: Optional[uuid.UUID] = None
    warehouse_id: uuid.UUID
    delivery_date: date
    driver_id: Optional[uuid.UUID] = None
    vehicle: Optional[str] = None
    notes: Optional[str] = None
    order_ids: List[uuid.UUID]


class DeliveryUpdateRequest(BaseModel):
    status: DeliveryStatus
    delivery_notes: Optional[str] = None
    signature_url: Optional[str] = None
    proof_photo_url: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


@router.get("", response_model=list)
async def list_deliveries(
    delivery_date: Optional[date] = None,
    status: Optional[DeliveryStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(DeliveryOrder)
        .where(
            DeliveryOrder.organization_id == current_user.organization_id,
            DeliveryOrder.is_deleted == False,
        )
        .order_by(DeliveryOrder.delivery_date.desc())
    )
    if delivery_date:
        query = query.where(DeliveryOrder.delivery_date == delivery_date)
    if status:
        query = query.where(DeliveryOrder.status == status)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("", status_code=201)
async def create_delivery(
    data: DeliveryOrderCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_DELIVERY)),
    db: AsyncSession = Depends(get_db),
):
    from app.modules.sales.models.order import SalesOrder

    number = await generate_number(db, "delivery_order", current_user.organization_id, "delivery_orders")

    delivery = DeliveryOrder(
        organization_id=current_user.organization_id,
        number=number,
        status=DeliveryStatus.PLANNED,
        created_by=current_user.id,
        route_id=data.route_id,
        warehouse_id=data.warehouse_id,
        delivery_date=data.delivery_date,
        driver_id=data.driver_id,
        vehicle=data.vehicle,
        notes=data.notes,
    )
    db.add(delivery)
    await db.flush()

    for seq, order_id in enumerate(data.order_ids):
        so_result = await db.execute(select(SalesOrder).where(SalesOrder.id == order_id))
        so = so_result.scalar_one_or_none()
        if so:
            item = DeliveryOrderItem(
                organization_id=current_user.organization_id,
                delivery_id=delivery.id,
                sales_order_id=order_id,
                customer_id=so.customer_id,
                status=DeliveryStatus.PLANNED,
                sequence=seq + 1,
            )
            db.add(item)

    await db.commit()
    await db.refresh(delivery, ["items"])
    return delivery


@router.get("/{delivery_id}")
async def get_delivery(
    delivery_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_ROUTES)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(DeliveryOrder).where(
            DeliveryOrder.id == delivery_id,
            DeliveryOrder.organization_id == current_user.organization_id,
        )
    )
    delivery = result.scalar_one_or_none()
    if not delivery:
        from app.shared.exceptions import NotFoundError

        raise NotFoundError("DeliveryOrder", str(delivery_id))
    await db.refresh(delivery, ["items"])
    return delivery


@router.patch("/{delivery_id}/items/{item_id}")
async def update_delivery_item(
    delivery_id: uuid.UUID,
    item_id: uuid.UUID,
    data: DeliveryUpdateRequest,
    current_user: User = Depends(require_permissions(Permission.MANAGE_DELIVERY)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(DeliveryOrderItem).where(
            DeliveryOrderItem.id == item_id,
            DeliveryOrderItem.delivery_id == delivery_id,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        from app.shared.exceptions import NotFoundError

        raise NotFoundError("DeliveryOrderItem", str(item_id))

    item.status = data.status
    if data.delivery_notes:
        item.delivery_notes = data.delivery_notes
    if data.signature_url:
        item.signature_url = data.signature_url
    if data.proof_photo_url:
        item.proof_photo_url = data.proof_photo_url
    if data.latitude:
        item.latitude = data.latitude
    if data.longitude:
        item.longitude = data.longitude

    from datetime import datetime, timezone

    item.delivered_at = datetime.now(timezone.utc).isoformat()

    if data.status == DeliveryStatus.DELIVERED:
        from app.modules.sales.services.order_service import SalesOrderService

        so_service = SalesOrderService(db, current_user.organization_id)
        try:
            await so_service.mark_delivered(item.sales_order_id)
        except Exception as e:
            import logging

            logging.getLogger(__name__).warning(
                "mark_delivered failed for sales_order %s (delivery still saved): %s", item.sales_order_id, e
            )

    await db.commit()
    return {"status": item.status, "message": "Updated"}
