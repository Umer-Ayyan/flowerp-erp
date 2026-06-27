"""Fleet Trips & Maintenance API."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.freight.models.trips import (
    FleetTrip,
    TripStatus,
    FleetMaintenance,
    MaintenanceStatus,
    MaintenanceType,
)

router = APIRouter(tags=["Fleet"])


def _org(user: User):
    if not user.organization_id:
        raise HTTPException(403, "No organization")
    return user.organization_id


# ── Trips ─────────────────────────────────────────────────────────────────────


class TripCreate(BaseModel):
    trip_no: Optional[str] = None
    vehicle_id: Optional[uuid.UUID] = None
    driver_id: Optional[uuid.UUID] = None
    status: TripStatus = TripStatus.PLANNED
    origin: Optional[str] = None
    destination: Optional[str] = None
    departure_at: Optional[datetime] = None
    arrival_at: Optional[datetime] = None
    distance_km: Optional[float] = None
    fuel_used_liters: Optional[float] = None
    fuel_cost: Optional[float] = None
    cargo_description: Optional[str] = None
    shipment_ref: Optional[str] = None
    notes: Optional[str] = None


def _trip_dict(t: FleetTrip) -> dict:
    return {
        "id": str(t.id),
        "trip_no": t.trip_no,
        "vehicle_id": str(t.vehicle_id) if t.vehicle_id else None,
        "driver_id": str(t.driver_id) if t.driver_id else None,
        "status": t.status,
        "origin": t.origin,
        "destination": t.destination,
        "departure_at": t.departure_at.isoformat() if t.departure_at else None,
        "arrival_at": t.arrival_at.isoformat() if t.arrival_at else None,
        "distance_km": float(t.distance_km) if t.distance_km else None,
        "fuel_used_liters": float(t.fuel_used_liters) if t.fuel_used_liters else None,
        "fuel_cost": float(t.fuel_cost) if t.fuel_cost else None,
        "cargo_description": t.cargo_description,
        "shipment_ref": t.shipment_ref,
        "notes": t.notes,
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }


def _auto_trip_no() -> str:
    import random
    import string

    s = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
    return f"TRP-{s}"


@router.get("/fleet/trips")
async def list_trips(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[TripStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(FleetTrip).where(FleetTrip.organization_id == org_id, FleetTrip.is_deleted == False)
    if status:
        q = q.where(FleetTrip.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(FleetTrip.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_trip_dict(t) for t in items]}


@router.post("/fleet/trips", status_code=201)
async def create_trip(
    data: TripCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    trip_no = data.trip_no or _auto_trip_no()
    t = FleetTrip(
        organization_id=org_id, trip_no=trip_no, **{k: v for k, v in data.model_dump().items() if k != "trip_no"}
    )
    db.add(t)
    await db.commit()
    await db.refresh(t)
    return _trip_dict(t)


@router.patch("/fleet/trips/{trip_id}")
async def update_trip(
    trip_id: uuid.UUID,
    data: TripCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(FleetTrip).where(FleetTrip.id == trip_id, FleetTrip.organization_id == org_id))
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Trip not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(t, k, v)
    await db.commit()
    await db.refresh(t)
    return _trip_dict(t)


@router.delete("/fleet/trips/{trip_id}", status_code=204)
async def delete_trip(
    trip_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(FleetTrip).where(FleetTrip.id == trip_id, FleetTrip.organization_id == org_id))
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Not found")
    t.is_deleted = True
    await db.commit()


# ── Maintenance ───────────────────────────────────────────────────────────────


class MaintenanceCreate(BaseModel):
    vehicle_id: uuid.UUID
    maintenance_type: MaintenanceType
    status: MaintenanceStatus = MaintenanceStatus.SCHEDULED
    description: Optional[str] = None
    vendor: Optional[str] = None
    scheduled_date: Optional[datetime] = None
    completed_date: Optional[datetime] = None
    cost: Optional[float] = None
    odometer_km: Optional[int] = None
    notes: Optional[str] = None


def _maint_dict(m: FleetMaintenance) -> dict:
    return {
        "id": str(m.id),
        "vehicle_id": str(m.vehicle_id),
        "maintenance_type": m.maintenance_type,
        "status": m.status,
        "description": m.description,
        "vendor": m.vendor,
        "scheduled_date": m.scheduled_date.isoformat() if m.scheduled_date else None,
        "completed_date": m.completed_date.isoformat() if m.completed_date else None,
        "cost": float(m.cost) if m.cost else None,
        "odometer_km": m.odometer_km,
        "notes": m.notes,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }


@router.get("/fleet/maintenance")
async def list_maintenance(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    vehicle_id: Optional[uuid.UUID] = None,
    status: Optional[MaintenanceStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(FleetMaintenance).where(FleetMaintenance.organization_id == org_id, FleetMaintenance.is_deleted == False)
    if vehicle_id:
        q = q.where(FleetMaintenance.vehicle_id == vehicle_id)
    if status:
        q = q.where(FleetMaintenance.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (
            await db.execute(
                q.order_by(FleetMaintenance.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
            )
        )
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_maint_dict(m) for m in items]}


@router.post("/fleet/maintenance", status_code=201)
async def create_maintenance(
    data: MaintenanceCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    m = FleetMaintenance(organization_id=org_id, **data.model_dump())
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return _maint_dict(m)


@router.patch("/fleet/maintenance/{maint_id}")
async def update_maintenance(
    maint_id: uuid.UUID,
    data: MaintenanceCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(FleetMaintenance).where(FleetMaintenance.id == maint_id, FleetMaintenance.organization_id == org_id)
    )
    m = result.scalar_one_or_none()
    if not m:
        raise HTTPException(404, "Not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(m, k, v)
    await db.commit()
    await db.refresh(m)
    return _maint_dict(m)
