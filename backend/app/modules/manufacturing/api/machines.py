from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.manufacturing.models.manufacturing import Machine, MachineStatus

router = APIRouter()


def _machine_dict(m: Machine) -> dict:
    return {
        "id": str(m.id),
        "machine_no": m.machine_no,
        "name": m.name,
        "machine_type": m.machine_type,
        "location": m.location,
        "status": m.status,
        "capacity_per_hour": m.capacity_per_hour,
        "capacity_unit": m.capacity_unit,
        "last_maintenance": m.last_maintenance.isoformat() if m.last_maintenance else None,
        "next_maintenance": m.next_maintenance.isoformat() if m.next_maintenance else None,
        "hourly_cost": m.hourly_cost,
        "notes": m.notes,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


@router.get("")
async def list_machines(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Machine).where(
        Machine.organization_id == current_user.organization_id,
        Machine.is_deleted == False,
    )
    if status:
        q = q.where(Machine.status == status)
    q = q.order_by(Machine.machine_no)
    result = await db.execute(q)
    return [_machine_dict(m) for m in result.scalars().all()]


@router.post("", status_code=201)
async def create_machine(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count = await db.execute(select(func.count()).where(Machine.organization_id == current_user.organization_id))
    n = (count.scalar() or 0) + 1
    m = Machine(
        organization_id=current_user.organization_id,
        machine_no=payload.get("machine_no") or f"MCH-{n:04d}",
        name=payload["name"],
        machine_type=payload.get("machine_type"),
        location=payload.get("location"),
        status=payload.get("status", MachineStatus.ACTIVE),
        capacity_per_hour=float(payload["capacity_per_hour"]) if payload.get("capacity_per_hour") else None,
        capacity_unit=payload.get("capacity_unit"),
        last_maintenance=datetime.fromisoformat(payload["last_maintenance"])
        if payload.get("last_maintenance")
        else None,
        next_maintenance=datetime.fromisoformat(payload["next_maintenance"])
        if payload.get("next_maintenance")
        else None,
        hourly_cost=float(payload.get("hourly_cost", 0)),
        notes=payload.get("notes"),
    )
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return _machine_dict(m)


@router.put("/{machine_id}")
async def update_machine(
    machine_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Machine).where(
            Machine.id == uuid.UUID(machine_id),
            Machine.organization_id == current_user.organization_id,
        )
    )
    m = result.scalar_one_or_none()
    if not m:
        raise HTTPException(404, "Machine not found")

    for field in [
        "name",
        "machine_type",
        "location",
        "status",
        "capacity_per_hour",
        "capacity_unit",
        "hourly_cost",
        "notes",
    ]:
        if field in payload:
            setattr(m, field, payload[field])
    if "last_maintenance" in payload and payload["last_maintenance"]:
        m.last_maintenance = datetime.fromisoformat(payload["last_maintenance"])
    if "next_maintenance" in payload and payload["next_maintenance"]:
        m.next_maintenance = datetime.fromisoformat(payload["next_maintenance"])

    await db.commit()
    await db.refresh(m)
    return _machine_dict(m)


@router.delete("/{machine_id}")
async def delete_machine(
    machine_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Machine).where(
            Machine.id == uuid.UUID(machine_id),
            Machine.organization_id == current_user.organization_id,
        )
    )
    m = result.scalar_one_or_none()
    if not m:
        raise HTTPException(404, "Machine not found")
    m.is_deleted = True
    await db.commit()
    return {"deleted": True}
