"""Shipments CRUD API."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.freight.models.shipment import Shipment, ShipmentMode, ShipmentStatus, FreightType

router = APIRouter(prefix="/shipments", tags=["Shipments"])


def _org_check(user: User):
    if not user.organization_id:
        raise HTTPException(status_code=403, detail="No organization")
    return user.organization_id


class ShipmentCreate(BaseModel):
    reference_no: Optional[str] = None
    bl_number: Optional[str] = None
    awb_number: Optional[str] = None
    booking_ref: Optional[str] = None
    mode: ShipmentMode
    freight_type: Optional[FreightType] = None
    status: ShipmentStatus = ShipmentStatus.DRAFT
    shipper_name: Optional[str] = None
    shipper_address: Optional[str] = None
    consignee_name: Optional[str] = None
    consignee_address: Optional[str] = None
    notify_party: Optional[str] = None
    origin_port: Optional[str] = None
    origin_country: Optional[str] = None
    destination_port: Optional[str] = None
    destination_country: Optional[str] = None
    carrier: Optional[str] = None
    vessel_flight: Optional[str] = None
    etd: Optional[datetime] = None
    eta: Optional[datetime] = None
    description: Optional[str] = None
    packages: Optional[int] = None
    gross_weight_kg: Optional[float] = None
    volume_cbm: Optional[float] = None
    chargeable_weight: Optional[float] = None
    freight_charges: Optional[float] = None
    local_charges: Optional[float] = None
    customs_duty: Optional[float] = None
    total_charges: Optional[float] = None
    currency: str = "USD"
    internal_notes: Optional[str] = None


class ShipmentUpdate(BaseModel):
    bl_number: Optional[str] = None
    awb_number: Optional[str] = None
    booking_ref: Optional[str] = None
    mode: Optional[ShipmentMode] = None
    freight_type: Optional[FreightType] = None
    status: Optional[ShipmentStatus] = None
    shipper_name: Optional[str] = None
    shipper_address: Optional[str] = None
    consignee_name: Optional[str] = None
    consignee_address: Optional[str] = None
    notify_party: Optional[str] = None
    origin_port: Optional[str] = None
    origin_country: Optional[str] = None
    destination_port: Optional[str] = None
    destination_country: Optional[str] = None
    carrier: Optional[str] = None
    vessel_flight: Optional[str] = None
    etd: Optional[datetime] = None
    eta: Optional[datetime] = None
    atd: Optional[datetime] = None
    ata: Optional[datetime] = None
    description: Optional[str] = None
    packages: Optional[int] = None
    gross_weight_kg: Optional[float] = None
    volume_cbm: Optional[float] = None
    chargeable_weight: Optional[float] = None
    freight_charges: Optional[float] = None
    local_charges: Optional[float] = None
    customs_duty: Optional[float] = None
    total_charges: Optional[float] = None
    currency: Optional[str] = None
    internal_notes: Optional[str] = None


def _auto_ref(org_id: uuid.UUID) -> str:
    import random
    import string

    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"SHP-{suffix}"


def _ship_dict(s: Shipment) -> dict:
    return {
        "id": str(s.id),
        "reference_no": s.reference_no,
        "bl_number": s.bl_number,
        "awb_number": s.awb_number,
        "booking_ref": s.booking_ref,
        "mode": s.mode,
        "freight_type": s.freight_type,
        "status": s.status,
        "shipper_name": s.shipper_name,
        "consignee_name": s.consignee_name,
        "notify_party": s.notify_party,
        "origin_port": s.origin_port,
        "origin_country": s.origin_country,
        "destination_port": s.destination_port,
        "destination_country": s.destination_country,
        "carrier": s.carrier,
        "vessel_flight": s.vessel_flight,
        "etd": s.etd.isoformat() if s.etd else None,
        "eta": s.eta.isoformat() if s.eta else None,
        "atd": s.atd.isoformat() if s.atd else None,
        "ata": s.ata.isoformat() if s.ata else None,
        "description": s.description,
        "packages": s.packages,
        "gross_weight_kg": float(s.gross_weight_kg) if s.gross_weight_kg else None,
        "volume_cbm": float(s.volume_cbm) if s.volume_cbm else None,
        "chargeable_weight": float(s.chargeable_weight) if s.chargeable_weight else None,
        "freight_charges": float(s.freight_charges) if s.freight_charges else None,
        "local_charges": float(s.local_charges) if s.local_charges else None,
        "customs_duty": float(s.customs_duty) if s.customs_duty else None,
        "total_charges": float(s.total_charges) if s.total_charges else None,
        "currency": s.currency,
        "internal_notes": s.internal_notes,
        "shipper_address": s.shipper_address,
        "consignee_address": s.consignee_address,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "updated_at": s.updated_at.isoformat() if s.updated_at else None,
    }


@router.get("")
async def list_shipments(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[ShipmentStatus] = None,
    mode: Optional[ShipmentMode] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org_check(current_user)
    q = select(Shipment).where(Shipment.organization_id == org_id, Shipment.is_deleted == False)

    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                Shipment.reference_no.ilike(like),
                Shipment.bl_number.ilike(like),
                Shipment.awb_number.ilike(like),
                Shipment.shipper_name.ilike(like),
                Shipment.consignee_name.ilike(like),
            )
        )
    if status:
        q = q.where(Shipment.status == status)
    if mode:
        q = q.where(Shipment.mode == mode)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(Shipment.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [_ship_dict(s) for s in items],
    }


@router.post("", status_code=201)
async def create_shipment(
    data: ShipmentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org_check(current_user)
    ref = data.reference_no or _auto_ref(org_id)

    # Ensure unique reference
    existing = await db.execute(
        select(Shipment).where(Shipment.organization_id == org_id, Shipment.reference_no == ref)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail=f"Reference '{ref}' already exists")

    shipment = Shipment(
        organization_id=org_id, **{k: v for k, v in data.model_dump().items() if k != "reference_no"}, reference_no=ref
    )
    db.add(shipment)
    await db.commit()
    await db.refresh(shipment)
    return _ship_dict(shipment)


@router.get("/{shipment_id}")
async def get_shipment(
    shipment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org_check(current_user)
    result = await db.execute(
        select(Shipment).where(
            Shipment.id == shipment_id, Shipment.organization_id == org_id, Shipment.is_deleted == False
        )
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Shipment not found")
    return _ship_dict(s)


@router.patch("/{shipment_id}")
async def update_shipment(
    shipment_id: uuid.UUID,
    data: ShipmentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org_check(current_user)
    result = await db.execute(
        select(Shipment).where(
            Shipment.id == shipment_id, Shipment.organization_id == org_id, Shipment.is_deleted == False
        )
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Shipment not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(s, field, value)

    await db.commit()
    await db.refresh(s)
    return _ship_dict(s)


@router.delete("/{shipment_id}", status_code=204)
async def delete_shipment(
    shipment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org_check(current_user)
    result = await db.execute(select(Shipment).where(Shipment.id == shipment_id, Shipment.organization_id == org_id))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Shipment not found")
    s.is_deleted = True
    await db.commit()
