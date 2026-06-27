"""Order Picking API"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.inventory.models.picking import PickList, PickItem, PickListStatus, PickItemStatus
from app.modules.sales.models.order import SalesOrder, SalesOrderItem

router = APIRouter()


# ── Schemas ───────────────────────────────────────────────────────────────────


class CreatePickListBody(BaseModel):
    sales_order_id: str
    assigned_to: Optional[str] = None
    notes: Optional[str] = None


class UpdatePickItemBody(BaseModel):
    quantity_picked: float
    status: str  # picked / partial / skipped
    notes: Optional[str] = None


class UpdatePickListBody(BaseModel):
    assigned_to: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


# ── Helpers ───────────────────────────────────────────────────────────────────


async def _next_pick_number(org_id: uuid.UUID, db: AsyncSession) -> str:
    year = datetime.now().year
    count = (
        await db.execute(
            select(func.count(PickList.id)).where(PickList.organization_id == org_id, PickList.is_deleted == False)
        )
    ).scalar() or 0
    return f"PICK-{year}-{count + 1:04d}"


def _pick_list_dict(pl: PickList) -> dict:
    items_total = len(pl.items)
    items_done = sum(1 for i in pl.items if i.status in ("picked", "partial"))
    return {
        "id": str(pl.id),
        "pick_number": pl.pick_number,
        "sales_order_id": str(pl.sales_order_id),
        "sales_order_number": pl.sales_order_number,
        "customer_name": pl.customer_name,
        "warehouse_name": pl.warehouse_name,
        "assigned_to": pl.assigned_to,
        "status": pl.status,
        "started_at": pl.started_at.isoformat() if pl.started_at else None,
        "completed_at": pl.completed_at.isoformat() if pl.completed_at else None,
        "notes": pl.notes,
        "created_at": pl.created_at.isoformat(),
        "items_total": items_total,
        "items_done": items_done,
        "progress_percent": round(items_done / items_total * 100) if items_total else 0,
        "items": [
            {
                "id": str(i.id),
                "product_name": i.product_name,
                "sku": i.sku,
                "location": i.location,
                "quantity_ordered": float(i.quantity_ordered),
                "quantity_picked": float(i.quantity_picked),
                "unit": i.unit,
                "status": i.status,
                "picked_at": i.picked_at.isoformat() if i.picked_at else None,
                "notes": i.notes,
            }
            for i in pl.items
        ],
    }


# ── Endpoints ─────────────────────────────────────────────────────────────────


@router.get("/picking")
async def list_pick_lists(
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(PickList).where(
        PickList.organization_id == current_user.organization_id,
        PickList.is_deleted == False,
    )
    if status:
        q = q.where(PickList.status == status)
    q = q.order_by(PickList.created_at.desc())
    rows = (await db.execute(q)).scalars().all()

    # eager-load items count without relationships
    result = []
    for pl in rows:
        items_q = await db.execute(select(PickItem).where(PickItem.pick_list_id == pl.id, PickItem.is_deleted == False))
        pl.items = list(items_q.scalars().all())
        result.append(_pick_list_dict(pl))
    return result


@router.post("/picking")
async def create_pick_list(
    body: CreatePickListBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Load sales order
    order = (
        await db.execute(
            select(SalesOrder).where(
                SalesOrder.id == uuid.UUID(body.sales_order_id),
                SalesOrder.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(404, "Sales order not found")

    # Load order items
    order_items = (await db.execute(select(SalesOrderItem).where(SalesOrderItem.order_id == order.id))).scalars().all()

    # Load customer name
    from app.modules.sales.models.customer import Customer

    customer = (await db.execute(select(Customer).where(Customer.id == order.customer_id))).scalar_one_or_none()

    # Load warehouse name
    warehouse_name = None
    if order.warehouse_id:
        from app.modules.inventory.models.warehouse import Warehouse

        wh = (await db.execute(select(Warehouse).where(Warehouse.id == order.warehouse_id))).scalar_one_or_none()
        if wh:
            warehouse_name = wh.name

    # Load product names
    from app.modules.inventory.models.product import Product

    pick_number = await _next_pick_number(current_user.organization_id, db)

    pl = PickList(
        organization_id=current_user.organization_id,
        pick_number=pick_number,
        sales_order_id=order.id,
        sales_order_number=order.number,
        customer_name=customer.name if customer else "Unknown",
        warehouse_id=order.warehouse_id,
        warehouse_name=warehouse_name,
        assigned_to=body.assigned_to,
        notes=body.notes,
        status=PickListStatus.PENDING,
    )
    db.add(pl)
    await db.flush()

    for oi in order_items:
        prod = (await db.execute(select(Product).where(Product.id == oi.product_id))).scalar_one_or_none()
        item = PickItem(
            organization_id=current_user.organization_id,
            pick_list_id=pl.id,
            sales_order_item_id=oi.id,
            product_id=oi.product_id,
            product_name=prod.name if prod else "Unknown",
            sku=prod.sku if prod else None,
            location=None,
            quantity_ordered=float(oi.quantity_ordered),
            unit=prod.unit_of_measure if prod and hasattr(prod, "unit_of_measure") else "pcs",
            status=PickItemStatus.PENDING,
        )
        db.add(item)

    await db.commit()
    await db.refresh(pl)

    items_res = (await db.execute(select(PickItem).where(PickItem.pick_list_id == pl.id))).scalars().all()
    pl.items = list(items_res)
    return _pick_list_dict(pl)


@router.get("/picking/{pick_id}")
async def get_pick_list(
    pick_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pl = (
        await db.execute(
            select(PickList).where(
                PickList.id == uuid.UUID(pick_id),
                PickList.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not pl:
        raise HTTPException(404, "Pick list not found")
    items = (
        (await db.execute(select(PickItem).where(PickItem.pick_list_id == pl.id, PickItem.is_deleted == False)))
        .scalars()
        .all()
    )
    pl.items = list(items)
    return _pick_list_dict(pl)


@router.put("/picking/{pick_id}")
async def update_pick_list(
    pick_id: str,
    body: UpdatePickListBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pl = (
        await db.execute(
            select(PickList).where(
                PickList.id == uuid.UUID(pick_id),
                PickList.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not pl:
        raise HTTPException(404)

    if body.assigned_to is not None:
        pl.assigned_to = body.assigned_to
    if body.notes is not None:
        pl.notes = body.notes
    if body.status:
        pl.status = PickListStatus(body.status)
        if body.status == "in_progress" and not pl.started_at:
            pl.started_at = datetime.now(timezone.utc)
        if body.status == "completed" and not pl.completed_at:
            pl.completed_at = datetime.now(timezone.utc)

    await db.commit()
    return {"ok": True}


@router.put("/picking/{pick_id}/items/{item_id}")
async def update_pick_item(
    pick_id: str,
    item_id: str,
    body: UpdatePickItemBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item = (
        await db.execute(
            select(PickItem).where(
                PickItem.id == uuid.UUID(item_id),
                PickItem.pick_list_id == uuid.UUID(pick_id),
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(404)

    item.quantity_picked = body.quantity_picked
    item.status = PickItemStatus(body.status)
    item.notes = body.notes
    if body.status in ("picked", "partial"):
        item.picked_at = datetime.now(timezone.utc)

    # Auto-update pick list status to in_progress
    pl = (await db.execute(select(PickList).where(PickList.id == uuid.UUID(pick_id)))).scalar_one_or_none()
    if pl and pl.status == PickListStatus.PENDING:
        pl.status = PickListStatus.IN_PROGRESS
        pl.started_at = datetime.now(timezone.utc)

    # Auto-complete if all items done
    all_items = (
        (
            await db.execute(
                select(PickItem).where(PickItem.pick_list_id == uuid.UUID(pick_id), PickItem.is_deleted == False)
            )
        )
        .scalars()
        .all()
    )
    if all(i.status in ("picked", "partial", "skipped") for i in all_items):
        if pl:
            pl.status = PickListStatus.COMPLETED
            pl.completed_at = datetime.now(timezone.utc)

    await db.commit()
    return {"ok": True, "status": item.status}


@router.put("/picking/{pick_id}/items/{item_id}/location")
async def update_item_location(
    pick_id: str,
    item_id: str,
    location: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item = (await db.execute(select(PickItem).where(PickItem.id == uuid.UUID(item_id)))).scalar_one_or_none()
    if not item:
        raise HTTPException(404)
    item.location = location
    await db.commit()
    return {"ok": True}


@router.get("/picking/stats/summary")
async def picking_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org = current_user.organization_id
    pending = (
        await db.execute(
            select(func.count(PickList.id)).where(
                PickList.organization_id == org, PickList.status == "pending", PickList.is_deleted == False
            )
        )
    ).scalar()
    in_progress = (
        await db.execute(
            select(func.count(PickList.id)).where(
                PickList.organization_id == org, PickList.status == "in_progress", PickList.is_deleted == False
            )
        )
    ).scalar()
    completed = (
        await db.execute(
            select(func.count(PickList.id)).where(
                PickList.organization_id == org, PickList.status == "completed", PickList.is_deleted == False
            )
        )
    ).scalar()
    return {"pending": pending, "in_progress": in_progress, "completed": completed}
