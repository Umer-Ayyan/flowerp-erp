from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.automotive.models.automotive import (
    AutomotiveVehicle as Vehicle,
    AutomotiveJobCard as JobCard,
    AutomotiveJobCardItem as JobCardItem,
    SparePart,
)

router = APIRouter()


def _vehicle_dict(v: Vehicle) -> dict:
    return {
        "id": str(v.id),
        "reg_number": v.reg_number,
        "make": v.make,
        "model": v.model,
        "year": v.year,
        "color": v.color,
        "engine_no": v.engine_no,
        "chassis_no": v.chassis_no,
        "customer_name": v.customer_name,
        "customer_phone": v.customer_phone,
        "notes": v.notes,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


def _item_dict(i: JobCardItem) -> dict:
    return {
        "id": str(i.id),
        "job_card_id": str(i.job_card_id),
        "item_type": i.item_type,
        "description": i.description,
        "part_number": i.part_number,
        "quantity": i.quantity,
        "unit_price": i.unit_price,
        "total_price": i.total_price,
    }


def _job_card_dict(jc: JobCard, vehicle: Vehicle | None = None) -> dict:
    return {
        "id": str(jc.id),
        "job_number": jc.job_number,
        "vehicle_id": str(jc.vehicle_id) if jc.vehicle_id else None,
        "vehicle_reg": vehicle.reg_number if vehicle else None,
        "vehicle_display": f"{vehicle.make} {vehicle.model}" if vehicle else None,
        "customer_name": jc.customer_name,
        "customer_phone": jc.customer_phone,
        "date_in": jc.date_in.isoformat() if jc.date_in else None,
        "date_out": jc.date_out.isoformat() if jc.date_out else None,
        "odometer_in": jc.odometer_in,
        "odometer_out": jc.odometer_out,
        "complaint": jc.complaint,
        "diagnosis": jc.diagnosis,
        "technician_name": jc.technician_name,
        "status": jc.status,
        "estimated_cost": jc.estimated_cost,
        "total_parts_cost": jc.total_parts_cost,
        "total_labour_cost": jc.total_labour_cost,
        "discount": jc.discount,
        "total_amount": jc.total_amount,
        "is_paid": jc.is_paid,
        "notes": jc.notes,
        "items": [_item_dict(item) for item in (jc.items or [])],
        "created_at": jc.created_at.isoformat() if jc.created_at else None,
    }


def _part_dict(p: SparePart) -> dict:
    return {
        "id": str(p.id),
        "part_number": p.part_number,
        "name": p.name,
        "category": p.category,
        "compatible_models": p.compatible_models,
        "quantity": p.quantity,
        "min_stock": p.min_stock,
        "cost_price": p.cost_price,
        "sale_price": p.sale_price,
        "supplier": p.supplier,
        "location": p.location,
        "is_low_stock": p.quantity <= p.min_stock,
    }


# ── Vehicles ──────────────────────────────────────────────────────────────────


@router.get("/vehicles")
async def list_vehicles(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Vehicle).where(Vehicle.tenant_id == current_user.tenant_id).order_by(Vehicle.created_at.desc())
    )
    return [_vehicle_dict(v) for v in result.scalars()]


@router.post("/vehicles")
async def create_vehicle(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    v = Vehicle(
        tenant_id=current_user.tenant_id,
        reg_number=data.get("reg_number", ""),
        make=data.get("make", ""),
        model=data.get("model", ""),
        year=data.get("year"),
        color=data.get("color"),
        engine_no=data.get("engine_no"),
        chassis_no=data.get("chassis_no"),
        customer_name=data.get("customer_name"),
        customer_phone=data.get("customer_phone"),
        notes=data.get("notes"),
    )
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return _vehicle_dict(v)


@router.get("/vehicles/{vehicle_id}")
async def get_vehicle(
    vehicle_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Vehicle).where(Vehicle.id == uuid.UUID(vehicle_id), Vehicle.tenant_id == current_user.tenant_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    return _vehicle_dict(v)


@router.put("/vehicles/{vehicle_id}")
async def update_vehicle(
    vehicle_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Vehicle).where(Vehicle.id == uuid.UUID(vehicle_id), Vehicle.tenant_id == current_user.tenant_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    for field in [
        "reg_number",
        "make",
        "model",
        "year",
        "color",
        "engine_no",
        "chassis_no",
        "customer_name",
        "customer_phone",
        "notes",
    ]:
        if field in data:
            setattr(v, field, data[field])
    await db.commit()
    await db.refresh(v)
    return _vehicle_dict(v)


# ── Job Cards ─────────────────────────────────────────────────────────────────


@router.get("/job-cards")
async def list_job_cards(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(JobCard)
        .where(JobCard.tenant_id == current_user.tenant_id)
        .options(selectinload(JobCard.vehicle), selectinload(JobCard.items))
        .order_by(JobCard.created_at.desc())
    )
    jcs = result.scalars().all()
    return [_job_card_dict(jc, jc.vehicle) for jc in jcs]


@router.post("/job-cards")
async def create_job_card(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    # auto-generate job number
    year = datetime.now(timezone.utc).year
    count_result = await db.execute(
        select(func.count()).select_from(JobCard).where(JobCard.tenant_id == current_user.tenant_id)
    )
    count = count_result.scalar() or 0
    job_number = f"JC-{year}-{(count + 1):04d}"

    jc = JobCard(
        tenant_id=current_user.tenant_id,
        job_number=job_number,
        vehicle_id=uuid.UUID(data["vehicle_id"]) if data.get("vehicle_id") else None,
        customer_name=data.get("customer_name"),
        customer_phone=data.get("customer_phone"),
        date_in=date.fromisoformat(data["date_in"]) if data.get("date_in") else date.today(),
        complaint=data.get("complaint"),
        technician_name=data.get("technician_name"),
        estimated_cost=data.get("estimated_cost", 0.0),
        status="received",
    )
    db.add(jc)
    await db.commit()
    await db.refresh(jc)

    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(JobCard).where(JobCard.id == jc.id).options(selectinload(JobCard.vehicle), selectinload(JobCard.items))
    )
    jc = result.scalar_one()
    return _job_card_dict(jc, jc.vehicle)


@router.get("/job-cards/{jc_id}")
async def get_job_card(jc_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(JobCard)
        .where(JobCard.id == uuid.UUID(jc_id), JobCard.tenant_id == current_user.tenant_id)
        .options(selectinload(JobCard.vehicle), selectinload(JobCard.items))
    )
    jc = result.scalar_one_or_none()
    if not jc:
        raise HTTPException(404, "Job card not found")
    return _job_card_dict(jc, jc.vehicle)


@router.put("/job-cards/{jc_id}")
async def update_job_card(
    jc_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(JobCard)
        .where(JobCard.id == uuid.UUID(jc_id), JobCard.tenant_id == current_user.tenant_id)
        .options(selectinload(JobCard.vehicle), selectinload(JobCard.items))
    )
    jc = result.scalar_one_or_none()
    if not jc:
        raise HTTPException(404, "Job card not found")
    for field in [
        "customer_name",
        "customer_phone",
        "diagnosis",
        "technician_name",
        "odometer_in",
        "odometer_out",
        "estimated_cost",
        "total_parts_cost",
        "total_labour_cost",
        "discount",
        "total_amount",
        "is_paid",
        "notes",
        "status",
    ]:
        if field in data:
            setattr(jc, field, data[field])
    if "date_out" in data and data["date_out"]:
        jc.date_out = date.fromisoformat(data["date_out"])
    await db.commit()
    await db.refresh(jc)
    return _job_card_dict(jc, jc.vehicle)


@router.put("/job-cards/{jc_id}/status")
async def update_job_card_status(
    jc_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(JobCard).where(JobCard.id == uuid.UUID(jc_id), JobCard.tenant_id == current_user.tenant_id)
    )
    jc = result.scalar_one_or_none()
    if not jc:
        raise HTTPException(404, "Job card not found")
    jc.status = data.get("status", jc.status)
    await db.commit()
    return {"status": jc.status}


@router.post("/job-cards/{jc_id}/items")
async def add_job_card_item(
    jc_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(JobCard).where(JobCard.id == uuid.UUID(jc_id), JobCard.tenant_id == current_user.tenant_id)
    )
    jc = result.scalar_one_or_none()
    if not jc:
        raise HTTPException(404, "Job card not found")

    qty = float(data.get("quantity", 1))
    unit_price = float(data.get("unit_price", 0))
    total = qty * unit_price

    item = JobCardItem(
        tenant_id=current_user.tenant_id,
        job_card_id=jc.id,
        item_type=data.get("item_type", "part"),
        description=data.get("description"),
        part_number=data.get("part_number"),
        quantity=qty,
        unit_price=unit_price,
        total_price=total,
    )
    db.add(item)

    # recalculate totals
    await db.flush()
    items_result = await db.execute(select(JobCardItem).where(JobCardItem.job_card_id == jc.id))
    all_items = items_result.scalars().all()
    jc.total_parts_cost = sum(i.total_price for i in all_items if i.item_type == "part")
    jc.total_labour_cost = sum(i.total_price for i in all_items if i.item_type == "labour")
    jc.total_amount = jc.total_parts_cost + jc.total_labour_cost - jc.discount

    await db.commit()
    await db.refresh(item)
    return _item_dict(item)


@router.delete("/job-cards/{jc_id}/items/{item_id}")
async def delete_job_card_item(
    jc_id: str, item_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(JobCardItem).where(JobCardItem.id == uuid.UUID(item_id), JobCardItem.job_card_id == uuid.UUID(jc_id))
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Item not found")
    await db.delete(item)

    # recalculate
    jc_result = await db.execute(select(JobCard).where(JobCard.id == uuid.UUID(jc_id)))
    jc = jc_result.scalar_one_or_none()
    if jc:
        await db.flush()
        items_result = await db.execute(select(JobCardItem).where(JobCardItem.job_card_id == jc.id))
        all_items = items_result.scalars().all()
        jc.total_parts_cost = sum(i.total_price for i in all_items if i.item_type == "part")
        jc.total_labour_cost = sum(i.total_price for i in all_items if i.item_type == "labour")
        jc.total_amount = jc.total_parts_cost + jc.total_labour_cost - jc.discount

    await db.commit()
    return {"ok": True}


# ── Spare Parts ───────────────────────────────────────────────────────────────


@router.get("/spare-parts/low-stock")
async def list_low_stock(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SparePart).where(
            SparePart.tenant_id == current_user.tenant_id,
            SparePart.quantity <= SparePart.min_stock,
        )
    )
    return [_part_dict(p) for p in result.scalars()]


@router.get("/spare-parts")
async def list_spare_parts(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SparePart).where(SparePart.tenant_id == current_user.tenant_id).order_by(SparePart.name)
    )
    return [_part_dict(p) for p in result.scalars()]


@router.post("/spare-parts")
async def create_spare_part(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    p = SparePart(
        tenant_id=current_user.tenant_id,
        part_number=data.get("part_number", ""),
        name=data.get("name", ""),
        category=data.get("category"),
        compatible_models=data.get("compatible_models"),
        quantity=int(data.get("quantity", 0)),
        min_stock=int(data.get("min_stock", 2)),
        cost_price=float(data.get("cost_price", 0)),
        sale_price=float(data.get("sale_price", 0)),
        supplier=data.get("supplier"),
        location=data.get("location"),
    )
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return _part_dict(p)


@router.put("/spare-parts/{part_id}")
async def update_spare_part(
    part_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(SparePart).where(SparePart.id == uuid.UUID(part_id), SparePart.tenant_id == current_user.tenant_id)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Part not found")
    for field in [
        "part_number",
        "name",
        "category",
        "compatible_models",
        "quantity",
        "min_stock",
        "cost_price",
        "sale_price",
        "supplier",
        "location",
    ]:
        if field in data:
            setattr(p, field, data[field])
    await db.commit()
    await db.refresh(p)
    return _part_dict(p)


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def automotive_dashboard(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = date.today()

    active_result = await db.execute(
        select(func.count())
        .select_from(JobCard)
        .where(
            JobCard.tenant_id == current_user.tenant_id,
            JobCard.status.in_(["received", "diagnosing", "in_repair"]),
        )
    )
    active_jobs = active_result.scalar() or 0

    ready_result = await db.execute(
        select(func.count())
        .select_from(JobCard)
        .where(
            JobCard.tenant_id == current_user.tenant_id,
            JobCard.status == "ready",
        )
    )
    ready_for_delivery = ready_result.scalar() or 0

    revenue_result = await db.execute(
        select(func.coalesce(func.sum(JobCard.total_amount), 0)).where(
            JobCard.tenant_id == current_user.tenant_id,
            JobCard.is_paid,
            func.date(JobCard.updated_at) == today,
        )
    )
    revenue_today = float(revenue_result.scalar() or 0)

    low_stock_result = await db.execute(
        select(func.count())
        .select_from(SparePart)
        .where(
            SparePart.tenant_id == current_user.tenant_id,
            SparePart.quantity <= SparePart.min_stock,
        )
    )
    low_stock_count = low_stock_result.scalar() or 0

    return {
        "active_jobs": active_jobs,
        "ready_for_delivery": ready_for_delivery,
        "revenue_today": revenue_today,
        "low_stock_count": low_stock_count,
    }
