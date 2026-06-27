from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import date
from dateutil.relativedelta import relativedelta
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.real_estate.models.real_estate import Property, Unit, Booking, Installment

router = APIRouter()


def _property_dict(p: Property) -> dict:
    return {
        "id": str(p.id),
        "name": p.name,
        "property_type": p.property_type,
        "location": p.location,
        "city": p.city,
        "total_units": p.total_units,
        "description": p.description,
        "amenities": p.amenities,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _unit_dict(u: Unit, property_name: str = "") -> dict:
    return {
        "id": str(u.id),
        "property_id": str(u.property_id),
        "property_name": property_name,
        "unit_number": u.unit_number,
        "unit_type": u.unit_type,
        "size_sqft": u.size_sqft,
        "size_marla": u.size_marla,
        "floor": u.floor,
        "total_price": u.total_price,
        "status": u.status,
    }


def _booking_dict(b: Booking) -> dict:
    return {
        "id": str(b.id),
        "unit_id": str(b.unit_id),
        "property_name": b.property_name,
        "unit_number": b.unit_number,
        "customer_name": b.customer_name,
        "customer_phone": b.customer_phone,
        "customer_cnic": b.customer_cnic,
        "booking_date": b.booking_date.isoformat() if b.booking_date else None,
        "total_price": b.total_price,
        "down_payment": b.down_payment,
        "down_payment_date": b.down_payment_date.isoformat() if b.down_payment_date else None,
        "installment_plan": b.installment_plan,
        "monthly_installment": b.monthly_installment,
        "paid_amount": b.paid_amount,
        "remaining_amount": b.remaining_amount,
        "status": b.status,
        "notes": b.notes,
        "created_at": b.created_at.isoformat() if b.created_at else None,
    }


def _installment_dict(i: Installment) -> dict:
    return {
        "id": str(i.id),
        "booking_id": str(i.booking_id),
        "installment_number": i.installment_number,
        "due_date": i.due_date.isoformat(),
        "amount": i.amount,
        "paid_date": i.paid_date.isoformat() if i.paid_date else None,
        "paid_amount": i.paid_amount,
        "status": i.status,
        "notes": i.notes,
    }


# ── Properties ────────────────────────────────────────────────────────────────


@router.get("/properties")
async def list_properties(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Property).where(Property.tenant_id == current_user.tenant_id).order_by(Property.name)
    )
    return [_property_dict(p) for p in result.scalars()]


@router.post("/properties")
async def create_property(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    p = Property(
        tenant_id=current_user.tenant_id,
        name=data.get("name", ""),
        property_type=data.get("property_type", "residential"),
        location=data.get("location"),
        city=data.get("city"),
        total_units=int(data.get("total_units", 0)),
        description=data.get("description"),
        amenities=data.get("amenities"),
    )
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return _property_dict(p)


@router.get("/properties/{property_id}")
async def get_property(
    property_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Property).where(Property.id == uuid.UUID(property_id), Property.tenant_id == current_user.tenant_id)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Property not found")
    return _property_dict(p)


@router.put("/properties/{property_id}")
async def update_property(
    property_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Property).where(Property.id == uuid.UUID(property_id), Property.tenant_id == current_user.tenant_id)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Property not found")
    for field in ["name", "property_type", "location", "city", "total_units", "description", "amenities"]:
        if field in data:
            setattr(p, field, data[field])
    await db.commit()
    await db.refresh(p)
    return _property_dict(p)


# ── Units ─────────────────────────────────────────────────────────────────────


@router.get("/units")
async def list_units(
    property_id: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy.orm import selectinload

    q = select(Unit).where(Unit.tenant_id == current_user.tenant_id).options(selectinload(Unit.property))
    if property_id:
        q = q.where(Unit.property_id == uuid.UUID(property_id))
    result = await db.execute(q.order_by(Unit.unit_number))
    units = result.scalars().all()
    return [_unit_dict(u, u.property.name if u.property else "") for u in units]


@router.post("/units")
async def create_unit(data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    u = Unit(
        tenant_id=current_user.tenant_id,
        property_id=uuid.UUID(data["property_id"]),
        unit_number=data.get("unit_number", ""),
        unit_type=data.get("unit_type", "apartment"),
        size_sqft=data.get("size_sqft"),
        size_marla=data.get("size_marla"),
        floor=data.get("floor"),
        total_price=float(data.get("total_price", 0)),
        status=data.get("status", "available"),
    )
    db.add(u)
    await db.commit()
    await db.refresh(u)
    return _unit_dict(u)


@router.put("/units/{unit_id}")
async def update_unit(
    unit_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Unit).where(Unit.id == uuid.UUID(unit_id), Unit.tenant_id == current_user.tenant_id)
    )
    u = result.scalar_one_or_none()
    if not u:
        raise HTTPException(404, "Unit not found")
    for field in ["unit_number", "unit_type", "size_sqft", "size_marla", "floor", "total_price", "status"]:
        if field in data:
            setattr(u, field, data[field])
    await db.commit()
    await db.refresh(u)
    return _unit_dict(u)


# ── Bookings ──────────────────────────────────────────────────────────────────


@router.get("/bookings")
async def list_bookings(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Booking).where(Booking.tenant_id == current_user.tenant_id).order_by(Booking.created_at.desc())
    )
    return [_booking_dict(b) for b in result.scalars()]


@router.post("/bookings")
async def create_booking(
    data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    unit_id = uuid.UUID(data["unit_id"])
    # Get unit info
    unit_result = await db.execute(select(Unit).where(Unit.id == unit_id))
    unit = unit_result.scalar_one_or_none()

    prop_name = ""
    if unit:
        prop_result = await db.execute(select(Property).where(Property.id == unit.property_id))
        prop = prop_result.scalar_one_or_none()
        prop_name = prop.name if prop else ""
        # Mark unit as booked
        unit.status = "booked"

    total_price = float(data.get("total_price", 0))
    down_payment = float(data.get("down_payment", 0))

    b = Booking(
        tenant_id=current_user.tenant_id,
        unit_id=unit_id,
        property_name=prop_name,
        unit_number=unit.unit_number if unit else data.get("unit_number"),
        customer_name=data.get("customer_name", ""),
        customer_phone=data.get("customer_phone"),
        customer_cnic=data.get("customer_cnic"),
        booking_date=date.fromisoformat(data["booking_date"]) if data.get("booking_date") else date.today(),
        total_price=total_price,
        down_payment=down_payment,
        down_payment_date=date.fromisoformat(data["down_payment_date"]) if data.get("down_payment_date") else None,
        installment_plan=int(data.get("installment_plan", 0)),
        monthly_installment=float(data.get("monthly_installment", 0)),
        paid_amount=down_payment,
        remaining_amount=total_price - down_payment,
        status="booked",
        notes=data.get("notes"),
    )
    db.add(b)
    await db.commit()
    await db.refresh(b)
    return _booking_dict(b)


@router.get("/bookings/{booking_id}")
async def get_booking(
    booking_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Booking).where(Booking.id == uuid.UUID(booking_id), Booking.tenant_id == current_user.tenant_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Booking not found")
    return _booking_dict(b)


@router.put("/bookings/{booking_id}")
async def update_booking(
    booking_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Booking).where(Booking.id == uuid.UUID(booking_id), Booking.tenant_id == current_user.tenant_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Booking not found")
    for field in [
        "customer_name",
        "customer_phone",
        "customer_cnic",
        "status",
        "notes",
        "paid_amount",
        "remaining_amount",
    ]:
        if field in data:
            setattr(b, field, data[field])
    await db.commit()
    await db.refresh(b)
    return _booking_dict(b)


# ── Installments ──────────────────────────────────────────────────────────────


@router.get("/bookings/{booking_id}/installments")
async def list_installments(
    booking_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Installment)
        .where(Installment.booking_id == uuid.UUID(booking_id))
        .order_by(Installment.installment_number)
    )
    return [_installment_dict(i) for i in result.scalars()]


@router.post("/bookings/{booking_id}/installments/generate")
async def generate_installments(
    booking_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Booking).where(Booking.id == uuid.UUID(booking_id), Booking.tenant_id == current_user.tenant_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Booking not found")
    if not b.monthly_installment or b.monthly_installment <= 0:
        raise HTTPException(400, "No installment plan configured")

    # Delete existing installments
    existing = await db.execute(select(Installment).where(Installment.booking_id == b.id))
    for inst in existing.scalars():
        await db.delete(inst)

    start_date = b.booking_date or date.today()
    installments = []
    for i in range(1, b.installment_plan + 1):
        due_date = start_date + relativedelta(months=i)
        inst = Installment(
            tenant_id=current_user.tenant_id,
            booking_id=b.id,
            installment_number=i,
            due_date=due_date,
            amount=b.monthly_installment,
            status="pending",
        )
        db.add(inst)
        installments.append(inst)

    await db.commit()
    return {"generated": len(installments)}


@router.put("/installments/{installment_id}/pay")
async def pay_installment(
    installment_id: str, data: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Installment).where(Installment.id == uuid.UUID(installment_id)))
    inst = result.scalar_one_or_none()
    if not inst:
        raise HTTPException(404, "Installment not found")

    paid_amount = float(data.get("paid_amount", inst.amount))
    paid_date_str = data.get("paid_date")
    inst.paid_amount = paid_amount
    inst.paid_date = date.fromisoformat(paid_date_str) if paid_date_str else date.today()
    inst.status = "paid" if paid_amount >= inst.amount else "pending"

    # Update booking paid/remaining
    booking_result = await db.execute(select(Booking).where(Booking.id == inst.booking_id))
    booking = booking_result.scalar_one_or_none()
    if booking:
        all_inst_result = await db.execute(select(Installment).where(Installment.booking_id == booking.id))
        all_insts = all_inst_result.scalars().all()
        booking.paid_amount = booking.down_payment + sum(i.paid_amount for i in all_insts)
        booking.remaining_amount = booking.total_price - booking.paid_amount

    await db.commit()
    await db.refresh(inst)
    return _installment_dict(inst)


# ── Dashboard ─────────────────────────────────────────────────────────────────


@router.get("/dashboard")
async def re_dashboard(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = date.today()
    first_of_month = today.replace(day=1)

    total_units_result = await db.execute(
        select(func.count()).select_from(Unit).where(Unit.tenant_id == current_user.tenant_id)
    )
    total_units = total_units_result.scalar() or 0

    available_result = await db.execute(
        select(func.count())
        .select_from(Unit)
        .where(Unit.tenant_id == current_user.tenant_id, Unit.status == "available")
    )
    available_units = available_result.scalar() or 0

    booked_result = await db.execute(
        select(func.count())
        .select_from(Unit)
        .where(Unit.tenant_id == current_user.tenant_id, Unit.status.in_(["booked", "sold"]))
    )
    booked_units = booked_result.scalar() or 0

    monthly_collection_result = await db.execute(
        select(func.coalesce(func.sum(Installment.paid_amount), 0)).where(
            Installment.paid_date >= first_of_month,
            Installment.paid_date <= today,
        )
    )
    monthly_collection = float(monthly_collection_result.scalar() or 0)

    overdue_result = await db.execute(
        select(func.count())
        .select_from(Installment)
        .where(
            Installment.status == "overdue",
        )
    )
    overdue_count = overdue_result.scalar() or 0

    # Also auto-mark overdue
    await db.execute(select(Installment).where(Installment.due_date < today, Installment.status == "pending"))

    return {
        "total_units": total_units,
        "available_units": available_units,
        "booked_units": booked_units,
        "monthly_collection": monthly_collection,
        "overdue_count": overdue_count,
    }
