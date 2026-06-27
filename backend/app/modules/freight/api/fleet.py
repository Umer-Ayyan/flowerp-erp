"""Fleet (Vehicles & Drivers) API."""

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
from app.modules.freight.models.fleet import Vehicle, Driver, VehicleType, VehicleStatus, DriverStatus

router = APIRouter(tags=["Fleet"])


def _org(user: User):
    if not user.organization_id:
        raise HTTPException(403, "No organization")
    return user.organization_id


# ── Vehicles ─────────────────────────────────────────────────────────────────


class VehicleCreate(BaseModel):
    registration_no: str
    vehicle_type: VehicleType
    make: Optional[str] = None
    model: Optional[str] = None
    year: Optional[int] = None
    capacity_tons: Optional[float] = None
    status: VehicleStatus = VehicleStatus.AVAILABLE
    insurance_expiry: Optional[datetime] = None
    fitness_expiry: Optional[datetime] = None
    notes: Optional[str] = None


def _vdict(v: Vehicle) -> dict:
    return {
        "id": str(v.id),
        "registration_no": v.registration_no,
        "vehicle_type": v.vehicle_type,
        "make": v.make,
        "model": v.model,
        "year": v.year,
        "capacity_tons": float(v.capacity_tons) if v.capacity_tons else None,
        "status": v.status,
        "insurance_expiry": v.insurance_expiry.isoformat() if v.insurance_expiry else None,
        "fitness_expiry": v.fitness_expiry.isoformat() if v.fitness_expiry else None,
        "notes": v.notes,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


@router.get("/fleet/vehicles")
async def list_vehicles(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[VehicleStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(Vehicle).where(Vehicle.organization_id == org_id, Vehicle.is_deleted == False)
    if status:
        q = q.where(Vehicle.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(Vehicle.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_vdict(v) for v in items]}


@router.post("/fleet/vehicles", status_code=201)
async def create_vehicle(
    data: VehicleCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    v = Vehicle(organization_id=org_id, **data.model_dump())
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return _vdict(v)


@router.patch("/fleet/vehicles/{vehicle_id}")
async def update_vehicle(
    vehicle_id: uuid.UUID,
    data: VehicleCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(Vehicle).where(Vehicle.id == vehicle_id, Vehicle.organization_id == org_id))
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    for k, val in data.model_dump(exclude_unset=True).items():
        setattr(v, k, val)
    await db.commit()
    await db.refresh(v)
    return _vdict(v)


# ── Drivers ──────────────────────────────────────────────────────────────────


class DriverCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    license_no: Optional[str] = None
    license_expiry: Optional[datetime] = None
    status: DriverStatus = DriverStatus.ACTIVE
    notes: Optional[str] = None


def _ddict(d: Driver) -> dict:
    return {
        "id": str(d.id),
        "name": d.name,
        "phone": d.phone,
        "license_no": d.license_no,
        "license_expiry": d.license_expiry.isoformat() if d.license_expiry else None,
        "status": d.status,
        "notes": d.notes,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


@router.get("/fleet/drivers")
async def list_drivers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(Driver).where(Driver.organization_id == org_id, Driver.is_deleted == False)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(Driver.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_ddict(d) for d in items]}


@router.post("/fleet/drivers", status_code=201)
async def create_driver(
    data: DriverCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    d = Driver(organization_id=org_id, **data.model_dump())
    db.add(d)
    await db.commit()
    await db.refresh(d)
    return _ddict(d)


@router.patch("/fleet/drivers/{driver_id}")
async def update_driver(
    driver_id: uuid.UUID,
    data: DriverCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(select(Driver).where(Driver.id == driver_id, Driver.organization_id == org_id))
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Driver not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(d, k, v)
    await db.commit()
    await db.refresh(d)
    return _ddict(d)
