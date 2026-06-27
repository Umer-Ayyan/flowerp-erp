"""Container Management API."""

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
from app.modules.freight.models.container import Container, ContainerType, ContainerStatus

router = APIRouter(prefix="/containers", tags=["Containers"])


def _org(u: User):
    if not u.organization_id:
        raise HTTPException(403, "No organization")
    return u.organization_id


def _cdict(c: Container) -> dict:
    return {
        "id": str(c.id),
        "container_no": c.container_no,
        "seal_no": c.seal_no,
        "container_type": c.container_type,
        "status": c.status,
        "shipment_ref": c.shipment_ref,
        "job_no": c.job_no,
        "bl_number": c.bl_number,
        "shipping_line": c.shipping_line,
        "vessel": c.vessel,
        "voyage": c.voyage,
        "origin_port": c.origin_port,
        "destination_port": c.destination_port,
        "gate_in": c.gate_in.isoformat() if c.gate_in else None,
        "loading_date": c.loading_date.isoformat() if c.loading_date else None,
        "eta": c.eta.isoformat() if c.eta else None,
        "discharge_date": c.discharge_date.isoformat() if c.discharge_date else None,
        "gate_out": c.gate_out.isoformat() if c.gate_out else None,
        "return_date": c.return_date.isoformat() if c.return_date else None,
        "cargo_description": c.cargo_description,
        "gross_weight_kg": float(c.gross_weight_kg) if c.gross_weight_kg else None,
        "tare_weight_kg": float(c.tare_weight_kg) if c.tare_weight_kg else None,
        "net_weight_kg": float(c.net_weight_kg) if c.net_weight_kg else None,
        "packages": c.packages,
        "free_days": c.free_days,
        "demurrage_per_day": float(c.demurrage_per_day) if c.demurrage_per_day else None,
        "notes": c.notes,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


class ContainerCreate(BaseModel):
    container_no: str
    seal_no: Optional[str] = None
    container_type: ContainerType
    status: ContainerStatus = ContainerStatus.EMPTY
    shipment_ref: Optional[str] = None
    job_no: Optional[str] = None
    bl_number: Optional[str] = None
    shipping_line: Optional[str] = None
    vessel: Optional[str] = None
    voyage: Optional[str] = None
    origin_port: Optional[str] = None
    destination_port: Optional[str] = None
    gate_in: Optional[datetime] = None
    loading_date: Optional[datetime] = None
    eta: Optional[datetime] = None
    discharge_date: Optional[datetime] = None
    gate_out: Optional[datetime] = None
    return_date: Optional[datetime] = None
    cargo_description: Optional[str] = None
    gross_weight_kg: Optional[float] = None
    tare_weight_kg: Optional[float] = None
    net_weight_kg: Optional[float] = None
    packages: Optional[int] = None
    free_days: Optional[int] = 7
    demurrage_per_day: Optional[float] = None
    notes: Optional[str] = None


@router.get("")
async def list_containers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[ContainerStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    q = select(Container).where(Container.organization_id == org_id, Container.is_deleted == False)
    if search:
        like = f"%{search}%"
        q = q.where(
            or_(
                Container.container_no.ilike(like),
                Container.bl_number.ilike(like),
                Container.shipment_ref.ilike(like),
                Container.vessel.ilike(like),
            )
        )
    if status:
        q = q.where(Container.status == status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (await db.execute(q.order_by(Container.created_at.desc()).offset((page - 1) * page_size).limit(page_size)))
        .scalars()
        .all()
    )
    return {"total": total, "page": page, "items": [_cdict(c) for c in items]}


@router.post("", status_code=201)
async def create_container(
    data: ContainerCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    c = Container(organization_id=org_id, **data.model_dump())
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return _cdict(c)


@router.patch("/{container_id}")
async def update_container(
    container_id: uuid.UUID,
    data: ContainerCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = _org(current_user)
    result = await db.execute(
        select(Container).where(Container.id == container_id, Container.organization_id == org_id)
    )
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Container not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(c, k, v)
    await db.commit()
    await db.refresh(c)
    return _cdict(c)


@router.delete("/{container_id}", status_code=204)
async def delete_container(
    container_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    org_id = _org(current_user)
    result = await db.execute(
        select(Container).where(Container.id == container_id, Container.organization_id == org_id)
    )
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Not found")
    c.is_deleted = True
    await db.commit()
