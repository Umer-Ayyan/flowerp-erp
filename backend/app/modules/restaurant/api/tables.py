from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.restaurant.models.restaurant import RestaurantTable, TableStatus

router = APIRouter()


def _table_dict(t: RestaurantTable) -> dict:
    return {
        "id": str(t.id),
        "table_no": t.table_no,
        "floor": t.floor,
        "zone": t.zone,
        "capacity": t.capacity,
        "status": t.status,
        "current_order_id": str(t.current_order_id) if t.current_order_id else None,
        "notes": t.notes,
    }


@router.get("")
async def list_tables(
    floor: str | None = None,
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(RestaurantTable).where(
        RestaurantTable.organization_id == current_user.organization_id,
        RestaurantTable.is_deleted == False,
    )
    if floor:
        q = q.where(RestaurantTable.floor == floor)
    if status:
        q = q.where(RestaurantTable.status == status)
    q = q.order_by(RestaurantTable.floor, RestaurantTable.table_no)
    result = await db.execute(q)
    return [_table_dict(t) for t in result.scalars().all()]


@router.post("", status_code=201)
async def create_table(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    table_no = payload.get("table_no") or payload.get("name")
    if not table_no:
        raise HTTPException(
            status_code=422, detail={"error": "VALIDATION_ERROR", "message": "table_no (or name) is required"}
        )
    t = RestaurantTable(
        organization_id=current_user.organization_id,
        table_no=table_no,
        floor=payload.get("floor"),
        zone=payload.get("zone"),
        capacity=int(payload.get("capacity", 4)),
        status=TableStatus.AVAILABLE,
        notes=payload.get("notes"),
    )
    db.add(t)
    await db.commit()
    await db.refresh(t)
    return _table_dict(t)


@router.put("/{table_id}")
async def update_table(
    table_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RestaurantTable).where(
            RestaurantTable.id == uuid.UUID(table_id),
            RestaurantTable.organization_id == current_user.organization_id,
        )
    )
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Table not found")
    for field in ["table_no", "floor", "zone", "capacity", "status", "notes"]:
        if field in payload:
            setattr(t, field, payload[field])
    await db.commit()
    await db.refresh(t)
    return _table_dict(t)


@router.delete("/{table_id}")
async def delete_table(
    table_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RestaurantTable).where(
            RestaurantTable.id == uuid.UUID(table_id),
            RestaurantTable.organization_id == current_user.organization_id,
        )
    )
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Table not found")
    t.is_deleted = True
    await db.commit()
    return {"deleted": True}
