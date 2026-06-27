from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, date, timedelta
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.hospital.models.hospital import (
    Patient,
    OPDVisit,
    IPDAdmission,
    LabTest,
    Doctor,
    Appointment,
    Ward,
    Bed,
    Pharmacy,
    Prescription,
    PrescriptionItem,
    Bill,
    BillItem,
    Vitals,
    DoctorPayroll,
    OTSchedule,
)

router = APIRouter()


# ── Helpers ───────────────────────────────────────────────────────────────────


def _patient_dict(p: Patient) -> dict:
    return {
        "id": str(p.id),
        "patient_number": p.patient_number,
        "name": p.name,
        "age": p.age,
        "gender": p.gender,
        "phone": p.phone,
        "address": p.address,
        "blood_group": p.blood_group,
        "emergency_contact": p.emergency_contact,
        "emergency_phone": p.emergency_phone,
        "date_of_birth": p.date_of_birth.isoformat() if p.date_of_birth else None,
        "mrn": p.mrn,
        "allergies": p.allergies,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _opd_dict(v: OPDVisit, patient_name: str = "", doctor_name: str = "") -> dict:
    return {
        "id": str(v.id),
        "visit_number": v.visit_number,
        "patient_id": str(v.patient_id),
        "patient_name": patient_name,
        "referring_doctor": v.referring_doctor,
        "doctor_id": str(v.doctor_id) if v.doctor_id else None,
        "doctor_name": doctor_name,
        "visit_date": v.visit_date.isoformat() if v.visit_date else None,
        "chief_complaint": v.chief_complaint,
        "diagnosis": v.diagnosis,
        "prescription": v.prescription,
        "notes": v.notes,
        "fee_amount": v.fee_amount,
        "status": v.status,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


def _ipd_dict(a: IPDAdmission, patient_name: str = "", doctor_name: str = "") -> dict:
    return {
        "id": str(a.id),
        "admission_number": a.admission_number,
        "patient_id": str(a.patient_id),
        "patient_name": patient_name,
        "doctor_id": a.doctor_id,
        "attending_doctor_id": str(a.attending_doctor_id) if a.attending_doctor_id else None,
        "attending_doctor_name": doctor_name,
        "ward": a.ward,
        "ward_id": str(a.ward_id) if a.ward_id else None,
        "bed_number": a.bed_number,
        "bed_id": str(a.bed_id) if a.bed_id else None,
        "admission_date": a.admission_date.isoformat() if a.admission_date else None,
        "discharge_date": a.discharge_date.isoformat() if a.discharge_date else None,
        "diagnosis": a.diagnosis,
        "notes": a.notes,
        "daily_rate": a.daily_rate,
        "total_charges": a.total_charges,
        "status": a.status,
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


def _lab_dict(t: LabTest, patient_name: str = "") -> dict:
    return {
        "id": str(t.id),
        "test_number": t.test_number,
        "patient_id": str(t.patient_id),
        "patient_name": patient_name,
        "visit_id": str(t.visit_id) if t.visit_id else None,
        "test_name": t.test_name,
        "test_date": t.test_date.isoformat() if t.test_date else None,
        "result": t.result,
        "normal_range": t.normal_range,
        "status": t.status,
        "fee": t.fee,
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }


def _doctor_dict(d: Doctor) -> dict:
    return {
        "id": str(d.id),
        "doctor_number": d.doctor_number,
        "name": d.name,
        "specialization": d.specialization,
        "phone": d.phone,
        "email": d.email,
        "qualification": d.qualification,
        "consultation_fee": d.consultation_fee,
        "availability": d.availability,
        "status": d.status,
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


def _appointment_dict(a: Appointment, patient_name: str = "", doctor_name: str = "") -> dict:
    return {
        "id": str(a.id),
        "appointment_number": a.appointment_number,
        "patient_id": str(a.patient_id),
        "patient_name": patient_name,
        "doctor_id": str(a.doctor_id),
        "doctor_name": doctor_name,
        "appointment_date": a.appointment_date.isoformat() if a.appointment_date else None,
        "appointment_time": a.appointment_time,
        "type": a.type,
        "status": a.status,
        "notes": a.notes,
        "fee": a.fee,
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


def _ward_dict(w: Ward, available: int = 0, occupied: int = 0) -> dict:
    return {
        "id": str(w.id),
        "name": w.name,
        "ward_type": w.ward_type,
        "total_beds": w.total_beds,
        "daily_rate": w.daily_rate,
        "available_beds": available,
        "occupied_beds": occupied,
    }


def _bed_dict(b: Bed, ward_name: str = "", patient_name: str = "") -> dict:
    return {
        "id": str(b.id),
        "bed_number": b.bed_number,
        "ward_id": str(b.ward_id),
        "ward_name": ward_name,
        "status": b.status,
        "patient_id": str(b.patient_id) if b.patient_id else None,
        "patient_name": patient_name,
    }


def _pharmacy_dict(m: Pharmacy) -> dict:
    today = date.today()
    is_expired = bool(m.expiry_date and m.expiry_date < today)
    is_expiring_soon = bool(m.expiry_date and not is_expired and m.expiry_date <= today + timedelta(days=30))
    return {
        "id": str(m.id),
        "medicine_name": m.medicine_name,
        "generic_name": m.generic_name,
        "category": m.category,
        "unit": m.unit,
        "stock_qty": m.stock_qty,
        "reorder_level": m.reorder_level,
        "unit_price": m.unit_price,
        "expiry_date": m.expiry_date.isoformat() if m.expiry_date else None,
        "batch_number": m.batch_number,
        "manufacturer": m.manufacturer,
        "low_stock": m.stock_qty <= m.reorder_level,
        "is_expired": is_expired,
        "is_expiring_soon": is_expiring_soon,
    }


def _prescription_dict(p: Prescription, patient_name: str = "", doctor_name: str = "") -> dict:
    return {
        "id": str(p.id),
        "prescription_number": p.prescription_number,
        "patient_id": str(p.patient_id),
        "patient_name": patient_name,
        "doctor_id": str(p.doctor_id) if p.doctor_id else None,
        "doctor_name": doctor_name,
        "visit_id": str(p.visit_id) if p.visit_id else None,
        "prescribed_date": p.prescribed_date.isoformat() if p.prescribed_date else None,
        "notes": p.notes,
        "status": p.status,
        "items": [_rx_item_dict(i) for i in (p.items or [])],
    }


def _rx_item_dict(i: PrescriptionItem) -> dict:
    return {
        "id": str(i.id),
        "medicine_id": str(i.medicine_id) if i.medicine_id else None,
        "medicine_name": i.medicine_name,
        "dosage": i.dosage,
        "duration": i.duration,
        "qty_dispensed": i.qty_dispensed,
        "dispensed": i.dispensed,
    }


def _bill_dict(b: Bill, patient_name: str = "") -> dict:
    return {
        "id": str(b.id),
        "bill_number": b.bill_number,
        "patient_id": str(b.patient_id),
        "patient_name": patient_name,
        "admission_id": str(b.admission_id) if b.admission_id else None,
        "bill_date": b.bill_date.isoformat() if b.bill_date else None,
        "subtotal": b.subtotal,
        "discount": b.discount,
        "tax": b.tax,
        "total": b.total,
        "paid_amount": b.paid_amount,
        "balance": b.balance,
        "payment_method": b.payment_method,
        "status": b.status,
        "notes": b.notes,
        "items": [_bill_item_dict(i) for i in (b.items or [])],
    }


def _bill_item_dict(i: BillItem) -> dict:
    return {
        "id": str(i.id),
        "description": i.description,
        "category": i.category,
        "qty": i.qty,
        "unit_price": i.unit_price,
        "total": i.total,
    }


def _vitals_dict(v: Vitals, patient_name: str = "") -> dict:
    return {
        "id": str(v.id),
        "patient_id": str(v.patient_id),
        "patient_name": patient_name,
        "admission_id": str(v.admission_id) if v.admission_id else None,
        "recorded_at": v.recorded_at.isoformat() if v.recorded_at else None,
        "blood_pressure": v.blood_pressure,
        "pulse": v.pulse,
        "temperature": v.temperature,
        "oxygen_saturation": v.oxygen_saturation,
        "weight": v.weight,
        "height": v.height,
        "notes": v.notes,
    }


def _payroll_dict(p: DoctorPayroll, doctor_name: str = "", specialization: str = "") -> dict:
    return {
        "id": str(p.id),
        "doctor_id": str(p.doctor_id),
        "doctor_name": doctor_name,
        "specialization": specialization,
        "month": p.month,
        "consultations_count": p.consultations_count,
        "consultation_revenue": p.consultation_revenue,
        "fixed_salary": p.fixed_salary,
        "total_amount": p.total_amount,
        "status": p.status,
        "payment_date": p.payment_date.isoformat() if p.payment_date else None,
    }


def _ot_dict(o: OTSchedule, patient_name: str = "", doctor_name: str = "") -> dict:
    return {
        "id": str(o.id),
        "ot_number": o.ot_number,
        "patient_id": str(o.patient_id),
        "patient_name": patient_name,
        "doctor_id": str(o.doctor_id),
        "doctor_name": doctor_name,
        "procedure_name": o.procedure_name,
        "scheduled_date": o.scheduled_date.isoformat() if o.scheduled_date else None,
        "scheduled_time": o.scheduled_time,
        "duration_minutes": o.duration_minutes,
        "anesthesia_type": o.anesthesia_type,
        "status": o.status,
        "pre_op_notes": o.pre_op_notes,
        "post_op_notes": o.post_op_notes,
    }


async def _next_number(db: AsyncSession, org_id: uuid.UUID, model, col_name: str, prefix: str) -> str:
    result = await db.execute(
        select(func.count())
        .select_from(model)
        .where(
            getattr(model, "organization_id") == org_id,
            model.is_deleted == False,
        )
    )
    count = result.scalar() or 0
    return f"{prefix}-{str(count + 1).zfill(5)}"


# ── Patients ──────────────────────────────────────────────────────────────────


@router.get("/patients")
async def list_patients(
    search: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Patient).where(
        Patient.organization_id == current_user.organization_id,
        Patient.is_deleted == False,
    )
    if search:
        q = q.where(Patient.name.ilike(f"%{search}%"))
    q = q.order_by(Patient.created_at.desc())
    result = await db.execute(q)
    patients = result.scalars().all()
    return [_patient_dict(p) for p in patients]


@router.post("/patients")
async def create_patient(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Patient, "patient_number", "PAT")
    patient = Patient(
        organization_id=current_user.organization_id,
        patient_number=number,
        mrn=number,
        name=body["name"],
        age=body.get("age"),
        gender=body.get("gender"),
        phone=body.get("phone"),
        address=body.get("address"),
        blood_group=body.get("blood_group"),
        emergency_contact=body.get("emergency_contact"),
        emergency_phone=body.get("emergency_phone"),
        date_of_birth=body.get("date_of_birth"),
        allergies=body.get("allergies"),
    )
    db.add(patient)
    await db.commit()
    await db.refresh(patient)
    return _patient_dict(patient)


@router.get("/patients/{patient_id}")
async def get_patient(
    patient_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Patient).where(
            Patient.id == uuid.UUID(patient_id), Patient.organization_id == current_user.organization_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Patient not found")
    return _patient_dict(p)


@router.put("/patients/{patient_id}")
async def update_patient(
    patient_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Patient).where(
            Patient.id == uuid.UUID(patient_id), Patient.organization_id == current_user.organization_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Patient not found")
    for field in [
        "name",
        "age",
        "gender",
        "phone",
        "address",
        "blood_group",
        "emergency_contact",
        "emergency_phone",
        "date_of_birth",
        "allergies",
    ]:
        if field in body:
            setattr(p, field, body[field])
    await db.commit()
    await db.refresh(p)
    return _patient_dict(p)


# ── OPD ───────────────────────────────────────────────────────────────────────


@router.get("/opd")
async def list_opd(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(OPDVisit, Patient.name, Doctor.name)
        .join(Patient, OPDVisit.patient_id == Patient.id)
        .outerjoin(Doctor, OPDVisit.doctor_id == Doctor.id)
        .where(OPDVisit.organization_id == current_user.organization_id, OPDVisit.is_deleted == False)
        .order_by(OPDVisit.created_at.desc())
    )
    result = await db.execute(q)
    rows = result.all()
    return [_opd_dict(v, pname or "", dname or "") for v, pname, dname in rows]


@router.post("/opd")
async def create_opd(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, OPDVisit, "visit_number", "OPD")
    visit = OPDVisit(
        organization_id=current_user.organization_id,
        visit_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        referring_doctor=body.get("referring_doctor") or body.get("doctor_id")
        if not _is_uuid(body.get("doctor_id"))
        else None,
        doctor_id=uuid.UUID(body["doctor_id"]) if body.get("doctor_id") and _is_uuid(body.get("doctor_id")) else None,
        visit_date=datetime.now(timezone.utc),
        chief_complaint=body.get("chief_complaint"),
        diagnosis=body.get("diagnosis"),
        prescription=body.get("prescription"),
        notes=body.get("notes"),
        fee_amount=float(body.get("fee_amount", 0)),
        status=body.get("status", "waiting"),
    )
    db.add(visit)
    await db.commit()
    await db.refresh(visit)
    p_result = await db.execute(select(Patient).where(Patient.id == visit.patient_id))
    patient = p_result.scalar_one_or_none()
    return _opd_dict(visit, patient.name if patient else "")


@router.put("/opd/{visit_id}")
async def update_opd(
    visit_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(OPDVisit).where(
            OPDVisit.id == uuid.UUID(visit_id), OPDVisit.organization_id == current_user.organization_id
        )
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "OPD visit not found")
    for field in ["chief_complaint", "diagnosis", "prescription", "notes", "fee_amount", "status", "referring_doctor"]:
        if field in body:
            setattr(v, field, body[field])
    if "doctor_id" in body and body["doctor_id"] and _is_uuid(body["doctor_id"]):
        v.doctor_id = uuid.UUID(body["doctor_id"])
    await db.commit()
    await db.refresh(v)
    p_result = await db.execute(select(Patient).where(Patient.id == v.patient_id))
    patient = p_result.scalar_one_or_none()
    return _opd_dict(v, patient.name if patient else "")


# ── IPD ───────────────────────────────────────────────────────────────────────


@router.get("/ipd")
async def list_ipd(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(IPDAdmission, Patient.name, Doctor.name)
        .join(Patient, IPDAdmission.patient_id == Patient.id)
        .outerjoin(Doctor, IPDAdmission.attending_doctor_id == Doctor.id)
        .where(IPDAdmission.organization_id == current_user.organization_id, IPDAdmission.is_deleted == False)
        .order_by(IPDAdmission.created_at.desc())
    )
    result = await db.execute(q)
    rows = result.all()
    return [_ipd_dict(a, pname or "", dname or "") for a, pname, dname in rows]


@router.post("/ipd")
async def create_ipd(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, IPDAdmission, "admission_number", "IPD")
    admission = IPDAdmission(
        organization_id=current_user.organization_id,
        admission_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        doctor_id=body.get("doctor_id") if not _is_uuid(body.get("doctor_id", "")) else None,
        attending_doctor_id=uuid.UUID(body["attending_doctor_id"]) if body.get("attending_doctor_id") else None,
        ward=body.get("ward"),
        ward_id=uuid.UUID(body["ward_id"]) if body.get("ward_id") else None,
        bed_number=body.get("bed_number"),
        bed_id=uuid.UUID(body["bed_id"]) if body.get("bed_id") else None,
        admission_date=datetime.now(timezone.utc),
        diagnosis=body.get("diagnosis"),
        notes=body.get("notes"),
        daily_rate=float(body.get("daily_rate", 0)),
        total_charges=float(body.get("total_charges", 0)),
        status="admitted",
    )
    db.add(admission)
    # Mark bed occupied
    if body.get("bed_id"):
        bed_res = await db.execute(select(Bed).where(Bed.id == uuid.UUID(body["bed_id"])))
        bed = bed_res.scalar_one_or_none()
        if bed:
            bed.status = "occupied"
            bed.patient_id = uuid.UUID(body["patient_id"])
    await db.commit()
    await db.refresh(admission)
    p_result = await db.execute(select(Patient).where(Patient.id == admission.patient_id))
    patient = p_result.scalar_one_or_none()
    return _ipd_dict(admission, patient.name if patient else "")


@router.put("/ipd/{admission_id}")
async def update_ipd(
    admission_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(IPDAdmission).where(
            IPDAdmission.id == uuid.UUID(admission_id), IPDAdmission.organization_id == current_user.organization_id
        )
    )
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, "IPD admission not found")
    for field in [
        "ward",
        "bed_number",
        "diagnosis",
        "notes",
        "daily_rate",
        "total_charges",
        "status",
        "doctor_id",
        "discharge_date",
    ]:
        if field in body:
            setattr(a, field, body[field])
    if body.get("attending_doctor_id"):
        a.attending_doctor_id = uuid.UUID(body["attending_doctor_id"])
    if body.get("status") == "discharged" and not a.discharge_date:
        a.discharge_date = datetime.now(timezone.utc)
        # Release bed
        if a.bed_id:
            bed_res = await db.execute(select(Bed).where(Bed.id == a.bed_id))
            bed = bed_res.scalar_one_or_none()
            if bed:
                bed.status = "available"
                bed.patient_id = None
    await db.commit()
    await db.refresh(a)
    p_result = await db.execute(select(Patient).where(Patient.id == a.patient_id))
    patient = p_result.scalar_one_or_none()
    return _ipd_dict(a, patient.name if patient else "")


# ── Lab ───────────────────────────────────────────────────────────────────────


@router.get("/lab")
async def list_lab(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(LabTest, Patient.name)
        .join(Patient, LabTest.patient_id == Patient.id)
        .where(
            LabTest.organization_id == current_user.organization_id,
            LabTest.is_deleted == False,
        )
        .order_by(LabTest.created_at.desc())
    )
    result = await db.execute(q)
    rows = result.all()
    return [_lab_dict(t, pname) for t, pname in rows]


@router.post("/lab")
async def create_lab(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, LabTest, "test_number", "LAB")
    test = LabTest(
        organization_id=current_user.organization_id,
        test_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        visit_id=uuid.UUID(body["visit_id"]) if body.get("visit_id") else None,
        test_name=body["test_name"],
        test_date=datetime.now(timezone.utc),
        result=body.get("result"),
        normal_range=body.get("normal_range"),
        status=body.get("status", "pending"),
        fee=float(body.get("fee", 0)),
    )
    db.add(test)
    await db.commit()
    await db.refresh(test)
    p_result = await db.execute(select(Patient).where(Patient.id == test.patient_id))
    patient = p_result.scalar_one_or_none()
    return _lab_dict(test, patient.name if patient else "")


@router.put("/lab/{test_id}")
async def update_lab(
    test_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(LabTest).where(LabTest.id == uuid.UUID(test_id), LabTest.organization_id == current_user.organization_id)
    )
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Lab test not found")
    for field in ["test_name", "result", "normal_range", "status", "fee"]:
        if field in body:
            setattr(t, field, body[field])
    await db.commit()
    await db.refresh(t)
    p_result = await db.execute(select(Patient).where(Patient.id == t.patient_id))
    patient = p_result.scalar_one_or_none()
    return _lab_dict(t, patient.name if patient else "")


# ── Doctors ───────────────────────────────────────────────────────────────────


@router.get("/doctors")
async def list_doctors(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Doctor)
        .where(Doctor.organization_id == current_user.organization_id, Doctor.is_deleted == False)
        .order_by(Doctor.name)
    )
    result = await db.execute(q)
    return [_doctor_dict(d) for d in result.scalars().all()]


@router.post("/doctors")
async def create_doctor(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Doctor, "doctor_number", "DOC")
    doc = Doctor(
        organization_id=current_user.organization_id,
        doctor_number=number,
        name=body["name"],
        specialization=body.get("specialization"),
        phone=body.get("phone"),
        email=body.get("email"),
        qualification=body.get("qualification"),
        consultation_fee=float(body.get("consultation_fee", 0)),
        availability=body.get("availability"),
        status=body.get("status", "active"),
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return _doctor_dict(doc)


@router.get("/doctors/{doctor_id}")
async def get_doctor(
    doctor_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == uuid.UUID(doctor_id), Doctor.organization_id == current_user.organization_id)
    )
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Doctor not found")
    return _doctor_dict(d)


@router.put("/doctors/{doctor_id}")
async def update_doctor(
    doctor_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == uuid.UUID(doctor_id), Doctor.organization_id == current_user.organization_id)
    )
    d = result.scalar_one_or_none()
    if not d:
        raise HTTPException(404, "Doctor not found")
    for field in [
        "name",
        "specialization",
        "phone",
        "email",
        "qualification",
        "consultation_fee",
        "availability",
        "status",
    ]:
        if field in body:
            setattr(d, field, body[field])
    await db.commit()
    await db.refresh(d)
    return _doctor_dict(d)


@router.get("/doctors/{doctor_id}/appointments")
async def doctor_appointments(
    doctor_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Appointment, Patient.name)
        .join(Patient, Appointment.patient_id == Patient.id)
        .where(
            Appointment.organization_id == current_user.organization_id,
            Appointment.doctor_id == uuid.UUID(doctor_id),
            Appointment.is_deleted == False,
        )
        .order_by(Appointment.appointment_date.desc())
    )
    result = await db.execute(q)
    rows = result.all()
    d_res = await db.execute(select(Doctor).where(Doctor.id == uuid.UUID(doctor_id)))
    doc = d_res.scalar_one_or_none()
    dname = doc.name if doc else ""
    return [_appointment_dict(a, pname or "", dname) for a, pname in rows]


# ── Appointments ──────────────────────────────────────────────────────────────


@router.get("/appointments")
async def list_appointments(
    appt_date: str | None = None,
    doctor_id: str | None = None,
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Appointment, Patient.name, Doctor.name)
        .join(Patient, Appointment.patient_id == Patient.id)
        .join(Doctor, Appointment.doctor_id == Doctor.id)
        .where(Appointment.organization_id == current_user.organization_id, Appointment.is_deleted == False)
    )
    if appt_date:
        q = q.where(Appointment.appointment_date == appt_date)
    if doctor_id:
        q = q.where(Appointment.doctor_id == uuid.UUID(doctor_id))
    if status:
        q = q.where(Appointment.status == status)
    q = q.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time)
    result = await db.execute(q)
    rows = result.all()
    return [_appointment_dict(a, pname or "", dname or "") for a, pname, dname in rows]


@router.get("/appointments/today")
async def appointments_today(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    q = (
        select(Appointment, Patient.name, Doctor.name)
        .join(Patient, Appointment.patient_id == Patient.id)
        .join(Doctor, Appointment.doctor_id == Doctor.id)
        .where(
            Appointment.organization_id == current_user.organization_id,
            Appointment.is_deleted == False,
            Appointment.appointment_date == today,
        )
        .order_by(Doctor.name, Appointment.appointment_time)
    )
    result = await db.execute(q)
    rows = result.all()
    return [_appointment_dict(a, pname or "", dname or "") for a, pname, dname in rows]


@router.post("/appointments")
async def create_appointment(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Appointment, "appointment_number", "APT")
    appt = Appointment(
        organization_id=current_user.organization_id,
        appointment_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        doctor_id=uuid.UUID(body["doctor_id"]),
        appointment_date=body.get("appointment_date"),
        appointment_time=body.get("appointment_time"),
        type=body.get("type", "opd"),
        status=body.get("status", "scheduled"),
        notes=body.get("notes"),
        fee=float(body.get("fee", 0)),
    )
    db.add(appt)
    await db.commit()
    await db.refresh(appt)
    p_res = await db.execute(select(Patient).where(Patient.id == appt.patient_id))
    d_res = await db.execute(select(Doctor).where(Doctor.id == appt.doctor_id))
    patient = p_res.scalar_one_or_none()
    doctor = d_res.scalar_one_or_none()
    return _appointment_dict(appt, patient.name if patient else "", doctor.name if doctor else "")


@router.put("/appointments/{appt_id}")
async def update_appointment(
    appt_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == uuid.UUID(appt_id), Appointment.organization_id == current_user.organization_id
        )
    )
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, "Appointment not found")
    for field in ["status", "notes", "fee", "appointment_date", "appointment_time", "type"]:
        if field in body:
            setattr(a, field, body[field])
    await db.commit()
    await db.refresh(a)
    p_res = await db.execute(select(Patient).where(Patient.id == a.patient_id))
    d_res = await db.execute(select(Doctor).where(Doctor.id == a.doctor_id))
    patient = p_res.scalar_one_or_none()
    doctor = d_res.scalar_one_or_none()
    return _appointment_dict(a, patient.name if patient else "", doctor.name if doctor else "")


# ── Wards & Beds ──────────────────────────────────────────────────────────────


@router.get("/wards")
async def list_wards(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Ward)
        .where(Ward.organization_id == current_user.organization_id, Ward.is_deleted == False)
        .order_by(Ward.name)
    )
    result = await db.execute(q)
    wards = result.scalars().all()
    out = []
    for w in wards:
        avail = (
            await db.execute(
                select(func.count())
                .select_from(Bed)
                .where(Bed.ward_id == w.id, Bed.status == "available", Bed.is_deleted == False)
            )
        ).scalar() or 0
        occ = (
            await db.execute(
                select(func.count())
                .select_from(Bed)
                .where(Bed.ward_id == w.id, Bed.status == "occupied", Bed.is_deleted == False)
            )
        ).scalar() or 0
        out.append(_ward_dict(w, avail, occ))
    return out


@router.post("/wards")
async def create_ward(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ward = Ward(
        organization_id=current_user.organization_id,
        name=body["name"],
        ward_type=body.get("ward_type"),
        total_beds=int(body.get("total_beds", 0)),
        daily_rate=float(body.get("daily_rate", 0)),
    )
    db.add(ward)
    await db.commit()
    await db.refresh(ward)
    return _ward_dict(ward)


@router.put("/wards/{ward_id}")
async def update_ward(
    ward_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Ward).where(Ward.id == uuid.UUID(ward_id), Ward.organization_id == current_user.organization_id)
    )
    w = result.scalar_one_or_none()
    if not w:
        raise HTTPException(404, "Ward not found")
    for field in ["name", "ward_type", "total_beds", "daily_rate"]:
        if field in body:
            setattr(w, field, body[field])
    await db.commit()
    await db.refresh(w)
    return _ward_dict(w)


@router.get("/beds")
async def list_beds(
    ward_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Bed, Ward.name, Patient.name)
        .join(Ward, Bed.ward_id == Ward.id)
        .outerjoin(Patient, Bed.patient_id == Patient.id)
        .where(Bed.organization_id == current_user.organization_id, Bed.is_deleted == False)
    )
    if ward_id:
        q = q.where(Bed.ward_id == uuid.UUID(ward_id))
    q = q.order_by(Bed.bed_number)
    result = await db.execute(q)
    rows = result.all()
    return [_bed_dict(b, wname or "", pname or "") for b, wname, pname in rows]


@router.post("/beds")
async def create_bed(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bed = Bed(
        organization_id=current_user.organization_id,
        bed_number=body["bed_number"],
        ward_id=uuid.UUID(body["ward_id"]),
        status=body.get("status", "available"),
    )
    db.add(bed)
    await db.commit()
    await db.refresh(bed)
    return _bed_dict(bed)


@router.put("/beds/{bed_id}")
async def update_bed(
    bed_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Bed).where(Bed.id == uuid.UUID(bed_id), Bed.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Bed not found")
    for field in ["bed_number", "status"]:
        if field in body:
            setattr(b, field, body[field])
    await db.commit()
    await db.refresh(b)
    return _bed_dict(b)


@router.post("/beds/{bed_id}/assign")
async def assign_bed(
    bed_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Bed).where(Bed.id == uuid.UUID(bed_id), Bed.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Bed not found")
    b.status = "occupied"
    b.patient_id = uuid.UUID(body["patient_id"])
    await db.commit()
    return {"ok": True}


@router.post("/beds/{bed_id}/release")
async def release_bed(
    bed_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Bed).where(Bed.id == uuid.UUID(bed_id), Bed.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Bed not found")
    b.status = "available"
    b.patient_id = None
    await db.commit()
    return {"ok": True}


# ── Pharmacy ──────────────────────────────────────────────────────────────────


@router.get("/pharmacy")
async def list_pharmacy(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Pharmacy)
        .where(Pharmacy.organization_id == current_user.organization_id, Pharmacy.is_deleted == False)
        .order_by(Pharmacy.medicine_name)
    )
    result = await db.execute(q)
    return [_pharmacy_dict(m) for m in result.scalars().all()]


@router.post("/pharmacy")
async def create_pharmacy(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    med = Pharmacy(
        organization_id=current_user.organization_id,
        medicine_name=body["medicine_name"],
        generic_name=body.get("generic_name"),
        category=body.get("category"),
        unit=body.get("unit"),
        stock_qty=float(body.get("stock_qty", 0)),
        reorder_level=float(body.get("reorder_level", 10)),
        unit_price=float(body.get("unit_price", 0)),
        expiry_date=body.get("expiry_date"),
        batch_number=body.get("batch_number"),
        manufacturer=body.get("manufacturer"),
    )
    db.add(med)
    await db.commit()
    await db.refresh(med)
    return _pharmacy_dict(med)


@router.put("/pharmacy/{med_id}")
async def update_pharmacy(
    med_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Pharmacy).where(
            Pharmacy.id == uuid.UUID(med_id), Pharmacy.organization_id == current_user.organization_id
        )
    )
    m = result.scalar_one_or_none()
    if not m:
        raise HTTPException(404, "Medicine not found")
    for field in [
        "medicine_name",
        "generic_name",
        "category",
        "unit",
        "stock_qty",
        "reorder_level",
        "unit_price",
        "expiry_date",
        "batch_number",
        "manufacturer",
    ]:
        if field in body:
            setattr(m, field, body[field])
    await db.commit()
    await db.refresh(m)
    return _pharmacy_dict(m)


@router.get("/pharmacy/low-stock")
async def low_stock(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Pharmacy).where(
            Pharmacy.organization_id == current_user.organization_id,
            Pharmacy.is_deleted == False,
            Pharmacy.stock_qty <= Pharmacy.reorder_level,
        )
    )
    return [_pharmacy_dict(m) for m in result.scalars().all()]


@router.get("/pharmacy/expiring")
async def expiring_medicines(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    threshold = date.today() + timedelta(days=30)
    result = await db.execute(
        select(Pharmacy).where(
            Pharmacy.organization_id == current_user.organization_id,
            Pharmacy.is_deleted == False,
            Pharmacy.expiry_date <= threshold,
            Pharmacy.expiry_date >= date.today(),
        )
    )
    return [_pharmacy_dict(m) for m in result.scalars().all()]


# ── Prescriptions ─────────────────────────────────────────────────────────────


@router.get("/prescriptions")
async def list_prescriptions(
    patient_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload

    q = (
        select(Prescription)
        .options(selectinload(Prescription.items).selectinload(PrescriptionItem.medicine))
        .where(Prescription.organization_id == current_user.organization_id, Prescription.is_deleted == False)
    )
    if patient_id:
        q = q.where(Prescription.patient_id == uuid.UUID(patient_id))
    q = q.order_by(Prescription.prescribed_date.desc())
    result = await db.execute(q)
    prescriptions = result.scalars().all()
    out = []
    for p in prescriptions:
        p_res = await db.execute(select(Patient.name).where(Patient.id == p.patient_id))
        pname = p_res.scalar() or ""
        d_name = ""
        if p.doctor_id:
            d_res = await db.execute(select(Doctor.name).where(Doctor.id == p.doctor_id))
            d_name = d_res.scalar() or ""
        out.append(_prescription_dict(p, pname, d_name))
    return out


@router.post("/prescriptions")
async def create_prescription(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Prescription, "prescription_number", "RX")
    rx = Prescription(
        organization_id=current_user.organization_id,
        prescription_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        doctor_id=uuid.UUID(body["doctor_id"]) if body.get("doctor_id") else None,
        visit_id=uuid.UUID(body["visit_id"]) if body.get("visit_id") else None,
        prescribed_date=body.get("prescribed_date") or date.today(),
        notes=body.get("notes"),
        status="active",
    )
    db.add(rx)
    await db.flush()
    for item in body.get("items", []):
        rxi = PrescriptionItem(
            organization_id=current_user.organization_id,
            prescription_id=rx.id,
            medicine_id=uuid.UUID(item["medicine_id"]) if item.get("medicine_id") else None,
            medicine_name=item["medicine_name"],
            dosage=item.get("dosage"),
            duration=item.get("duration"),
        )
        db.add(rxi)
    await db.commit()
    await db.refresh(rx)
    return {"id": str(rx.id), "prescription_number": rx.prescription_number}


@router.put("/prescriptions/{rx_id}/dispense")
async def dispense_prescription(
    rx_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(Prescription)
        .options(selectinload(Prescription.items))
        .where(Prescription.id == uuid.UUID(rx_id), Prescription.organization_id == current_user.organization_id)
    )
    rx = result.scalar_one_or_none()
    if not rx:
        raise HTTPException(404, "Prescription not found")
    for item in rx.items:
        item.dispensed = True
        if item.medicine_id:
            med_res = await db.execute(select(Pharmacy).where(Pharmacy.id == item.medicine_id))
            med = med_res.scalar_one_or_none()
            if med and med.stock_qty >= item.qty_dispensed:
                med.stock_qty -= item.qty_dispensed
    rx.status = "dispensed"
    await db.commit()
    return {"ok": True}


# ── Billing ───────────────────────────────────────────────────────────────────


@router.get("/bills")
async def list_bills(
    patient_id: str | None = None,
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload

    q = (
        select(Bill)
        .options(selectinload(Bill.items))
        .where(Bill.organization_id == current_user.organization_id, Bill.is_deleted == False)
    )
    if patient_id:
        q = q.where(Bill.patient_id == uuid.UUID(patient_id))
    if status:
        q = q.where(Bill.status == status)
    q = q.order_by(Bill.bill_date.desc())
    result = await db.execute(q)
    bills = result.scalars().all()
    out = []
    for b in bills:
        p_res = await db.execute(select(Patient.name).where(Patient.id == b.patient_id))
        pname = p_res.scalar() or ""
        out.append(_bill_dict(b, pname))
    return out


@router.post("/bills")
async def create_bill(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Bill, "bill_number", "BILL")
    items = body.get("items", [])
    subtotal = sum(float(i.get("qty", 1)) * float(i.get("unit_price", 0)) for i in items)
    discount = float(body.get("discount", 0))
    tax = float(body.get("tax", 0))
    total = subtotal - discount + tax
    bill = Bill(
        organization_id=current_user.organization_id,
        bill_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        admission_id=uuid.UUID(body["admission_id"]) if body.get("admission_id") else None,
        bill_date=body.get("bill_date") or date.today(),
        subtotal=subtotal,
        discount=discount,
        tax=tax,
        total=total,
        paid_amount=0,
        balance=total,
        payment_method=body.get("payment_method", "cash"),
        status="pending",
        notes=body.get("notes"),
    )
    db.add(bill)
    await db.flush()
    for i in items:
        qty = float(i.get("qty", 1))
        up = float(i.get("unit_price", 0))
        bi = BillItem(
            organization_id=current_user.organization_id,
            bill_id=bill.id,
            description=i["description"],
            category=i.get("category"),
            qty=qty,
            unit_price=up,
            total=qty * up,
        )
        db.add(bi)
    await db.commit()
    await db.refresh(bill)
    return {"id": str(bill.id), "bill_number": bill.bill_number, "total": bill.total}


@router.put("/bills/{bill_id}/pay")
async def pay_bill(
    bill_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Bill).where(Bill.id == uuid.UUID(bill_id), Bill.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, "Bill not found")
    amount = float(body.get("amount", 0))
    b.paid_amount += amount
    b.balance = b.total - b.paid_amount
    if b.balance <= 0:
        b.status = "paid"
        b.balance = 0
    else:
        b.status = "partial"
    if body.get("payment_method"):
        b.payment_method = body["payment_method"]
    await db.commit()
    return {"ok": True, "balance": b.balance, "status": b.status}


@router.get("/bills/{bill_id}/print")
async def print_bill(
    bill_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(Bill)
        .options(selectinload(Bill.items))
        .where(Bill.id == uuid.UUID(bill_id), Bill.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404)
    p_res = await db.execute(select(Patient).where(Patient.id == b.patient_id))
    patient = p_res.scalar_one_or_none()
    return _bill_dict(b, patient.name if patient else "")


@router.post("/bills/generate-ipd")
async def generate_ipd_bill(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    admission_id = body.get("admission_id")
    if not admission_id:
        raise HTTPException(400, "admission_id required")
    res = await db.execute(
        select(IPDAdmission).where(
            IPDAdmission.id == uuid.UUID(admission_id), IPDAdmission.organization_id == current_user.organization_id
        )
    )
    adm = res.scalar_one_or_none()
    if not adm:
        raise HTTPException(404, "Admission not found")
    # Calculate days
    days = 1
    if adm.admission_date:
        end = adm.discharge_date or datetime.now(timezone.utc)
        diff = (end - adm.admission_date).days
        days = max(diff, 1)
    items = [
        {"description": f"Room charges ({days} days)", "category": "room", "qty": days, "unit_price": adm.daily_rate}
    ]
    # Lab tests
    lab_res = await db.execute(select(LabTest).where(LabTest.patient_id == adm.patient_id, LabTest.is_deleted == False))
    for t in lab_res.scalars().all():
        items.append({"description": f"Lab: {t.test_name}", "category": "lab", "qty": 1, "unit_price": t.fee})
    number = await _next_number(db, current_user.organization_id, Bill, "bill_number", "BILL")
    subtotal = sum(i["qty"] * i["unit_price"] for i in items)
    bill = Bill(
        organization_id=current_user.organization_id,
        bill_number=number,
        patient_id=adm.patient_id,
        admission_id=adm.id,
        bill_date=date.today(),
        subtotal=subtotal,
        discount=0,
        tax=0,
        total=subtotal,
        paid_amount=0,
        balance=subtotal,
        status="pending",
    )
    db.add(bill)
    await db.flush()
    for i in items:
        db.add(
            BillItem(
                organization_id=current_user.organization_id,
                bill_id=bill.id,
                description=i["description"],
                category=i["category"],
                qty=i["qty"],
                unit_price=i["unit_price"],
                total=i["qty"] * i["unit_price"],
            )
        )
    await db.commit()
    return {"id": str(bill.id), "bill_number": bill.bill_number, "total": bill.total}


# ── Vitals ────────────────────────────────────────────────────────────────────


@router.get("/vitals/{patient_id}")
async def patient_vitals(
    patient_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Vitals)
        .where(
            Vitals.organization_id == current_user.organization_id,
            Vitals.patient_id == uuid.UUID(patient_id),
            Vitals.is_deleted == False,
        )
        .order_by(Vitals.recorded_at.desc())
    )
    result = await db.execute(q)
    vitals = result.scalars().all()
    p_res = await db.execute(select(Patient.name).where(Patient.id == uuid.UUID(patient_id)))
    pname = p_res.scalar() or ""
    return [_vitals_dict(v, pname) for v in vitals]


@router.post("/vitals")
async def record_vitals(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    v = Vitals(
        organization_id=current_user.organization_id,
        patient_id=uuid.UUID(body["patient_id"]),
        admission_id=uuid.UUID(body["admission_id"]) if body.get("admission_id") else None,
        recorded_at=datetime.now(timezone.utc),
        blood_pressure=body.get("blood_pressure"),
        pulse=body.get("pulse"),
        temperature=body.get("temperature"),
        oxygen_saturation=body.get("oxygen_saturation"),
        weight=body.get("weight"),
        height=body.get("height"),
        notes=body.get("notes"),
    )
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return _vitals_dict(v)


# ── Doctor Payroll ────────────────────────────────────────────────────────────


@router.get("/doctor-payroll")
async def list_payroll(
    month: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(DoctorPayroll, Doctor.name, Doctor.specialization)
        .join(Doctor, DoctorPayroll.doctor_id == Doctor.id)
        .where(DoctorPayroll.organization_id == current_user.organization_id, DoctorPayroll.is_deleted == False)
    )
    if month:
        q = q.where(DoctorPayroll.month == month)
    result = await db.execute(q)
    rows = result.all()
    return [_payroll_dict(p, dname or "", spec or "") for p, dname, spec in rows]


@router.post("/doctor-payroll/generate")
async def generate_payroll(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    month = body.get("month")
    if not month:
        raise HTTPException(400, "month required")
    docs = (
        (
            await db.execute(
                select(Doctor).where(Doctor.organization_id == current_user.organization_id, Doctor.is_deleted == False)
            )
        )
        .scalars()
        .all()
    )
    created = []
    for doc in docs:
        # Count appointments in this month
        count = (
            await db.execute(
                select(func.count())
                .select_from(Appointment)
                .where(
                    Appointment.organization_id == current_user.organization_id,
                    Appointment.doctor_id == doc.id,
                    Appointment.status == "completed",
                    Appointment.is_deleted == False,
                )
            )
        ).scalar() or 0
        revenue = count * doc.consultation_fee
        total = revenue + float(body.get("fixed_salary", 0))
        p = DoctorPayroll(
            organization_id=current_user.organization_id,
            doctor_id=doc.id,
            month=month,
            consultations_count=count,
            consultation_revenue=revenue,
            fixed_salary=float(body.get("fixed_salary", 0)),
            total_amount=total,
            status="pending",
        )
        db.add(p)
        created.append(doc.name)
    await db.commit()
    return {"generated": len(created), "doctors": created}


@router.put("/doctor-payroll/{payroll_id}/pay")
async def pay_payroll(
    payroll_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(DoctorPayroll).where(
            DoctorPayroll.id == uuid.UUID(payroll_id), DoctorPayroll.organization_id == current_user.organization_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404)
    p.status = "paid"
    p.payment_date = date.today()
    await db.commit()
    return {"ok": True}


# ── OT Schedule ───────────────────────────────────────────────────────────────


@router.get("/ot")
async def list_ot(
    ot_date: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(OTSchedule, Patient.name, Doctor.name)
        .join(Patient, OTSchedule.patient_id == Patient.id)
        .join(Doctor, OTSchedule.doctor_id == Doctor.id)
        .where(OTSchedule.organization_id == current_user.organization_id, OTSchedule.is_deleted == False)
    )
    if ot_date:
        q = q.where(OTSchedule.scheduled_date == ot_date)
    q = q.order_by(OTSchedule.scheduled_date.desc(), OTSchedule.scheduled_time)
    result = await db.execute(q)
    rows = result.all()
    return [_ot_dict(o, pname or "", dname or "") for o, pname, dname in rows]


@router.post("/ot")
async def create_ot(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, OTSchedule, "ot_number", "OT")
    ot = OTSchedule(
        organization_id=current_user.organization_id,
        ot_number=number,
        patient_id=uuid.UUID(body["patient_id"]),
        doctor_id=uuid.UUID(body["doctor_id"]),
        procedure_name=body["procedure_name"],
        scheduled_date=body.get("scheduled_date"),
        scheduled_time=body.get("scheduled_time"),
        duration_minutes=int(body.get("duration_minutes", 60)),
        anesthesia_type=body.get("anesthesia_type"),
        status=body.get("status", "scheduled"),
        pre_op_notes=body.get("pre_op_notes"),
        post_op_notes=body.get("post_op_notes"),
    )
    db.add(ot)
    await db.commit()
    await db.refresh(ot)
    return {"id": str(ot.id), "ot_number": ot.ot_number}


@router.put("/ot/{ot_id}")
async def update_ot(
    ot_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(OTSchedule).where(
            OTSchedule.id == uuid.UUID(ot_id), OTSchedule.organization_id == current_user.organization_id
        )
    )
    o = result.scalar_one_or_none()
    if not o:
        raise HTTPException(404)
    for field in [
        "procedure_name",
        "scheduled_date",
        "scheduled_time",
        "duration_minutes",
        "anesthesia_type",
        "status",
        "pre_op_notes",
        "post_op_notes",
    ]:
        if field in body:
            setattr(o, field, body[field])
    await db.commit()
    await db.refresh(o)
    return {"ok": True}


# ── Summary ───────────────────────────────────────────────────────────────────


@router.get("/summary")
async def get_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    today = date.today()
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    total_patients = (
        await db.execute(
            select(func.count())
            .select_from(Patient)
            .where(Patient.organization_id == org_id, Patient.is_deleted == False)
        )
    ).scalar() or 0

    opd_today = (
        await db.execute(
            select(func.count())
            .select_from(OPDVisit)
            .where(
                OPDVisit.organization_id == org_id,
                OPDVisit.is_deleted == False,
                OPDVisit.visit_date >= today_start,
            )
        )
    ).scalar() or 0

    ipd_admitted = (
        await db.execute(
            select(func.count())
            .select_from(IPDAdmission)
            .where(
                IPDAdmission.organization_id == org_id,
                IPDAdmission.is_deleted == False,
                IPDAdmission.status == "admitted",
            )
        )
    ).scalar() or 0

    lab_pending = (
        await db.execute(
            select(func.count())
            .select_from(LabTest)
            .where(
                LabTest.organization_id == org_id,
                LabTest.is_deleted == False,
                LabTest.status == "pending",
            )
        )
    ).scalar() or 0

    beds_available = (
        await db.execute(
            select(func.count())
            .select_from(Bed)
            .where(Bed.organization_id == org_id, Bed.is_deleted == False, Bed.status == "available")
        )
    ).scalar() or 0

    beds_total = (
        await db.execute(
            select(func.count()).select_from(Bed).where(Bed.organization_id == org_id, Bed.is_deleted == False)
        )
    ).scalar() or 0

    revenue_today = (
        await db.execute(
            select(func.coalesce(func.sum(Bill.paid_amount), 0)).where(
                Bill.organization_id == org_id,
                Bill.is_deleted == False,
                Bill.bill_date == today,
            )
        )
    ).scalar() or 0

    appointments_today = (
        await db.execute(
            select(func.count())
            .select_from(Appointment)
            .where(
                Appointment.organization_id == org_id,
                Appointment.is_deleted == False,
                Appointment.appointment_date == today,
            )
        )
    ).scalar() or 0

    ot_scheduled = (
        await db.execute(
            select(func.count())
            .select_from(OTSchedule)
            .where(
                OTSchedule.organization_id == org_id,
                OTSchedule.is_deleted == False,
                OTSchedule.status == "scheduled",
            )
        )
    ).scalar() or 0

    low_stock_count = (
        await db.execute(
            select(func.count())
            .select_from(Pharmacy)
            .where(
                Pharmacy.organization_id == org_id,
                Pharmacy.is_deleted == False,
                Pharmacy.stock_qty <= Pharmacy.reorder_level,
            )
        )
    ).scalar() or 0

    return {
        "total_patients": total_patients,
        "opd_today": opd_today,
        "ipd_admitted": ipd_admitted,
        "lab_pending": lab_pending,
        "beds_available": beds_available,
        "beds_total": beds_total,
        "revenue_today": revenue_today,
        "appointments_today": appointments_today,
        "ot_scheduled": ot_scheduled,
        "low_stock_count": low_stock_count,
    }


# ── Util ──────────────────────────────────────────────────────────────────────


def _is_uuid(val: str | None) -> bool:
    if not val:
        return False
    try:
        uuid.UUID(val)
        return True
    except Exception:
        return False
