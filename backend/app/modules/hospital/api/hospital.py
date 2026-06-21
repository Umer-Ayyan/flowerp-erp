from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.hospital.models.hospital import Patient, OPDVisit, IPDAdmission, LabTest

router = APIRouter()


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
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _opd_dict(v: OPDVisit, patient_name: str = "") -> dict:
    return {
        "id": str(v.id),
        "visit_number": v.visit_number,
        "patient_id": str(v.patient_id),
        "patient_name": patient_name,
        "doctor_id": v.doctor_id,
        "visit_date": v.visit_date.isoformat() if v.visit_date else None,
        "chief_complaint": v.chief_complaint,
        "diagnosis": v.diagnosis,
        "prescription": v.prescription,
        "notes": v.notes,
        "fee_amount": v.fee_amount,
        "status": v.status,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


def _ipd_dict(a: IPDAdmission, patient_name: str = "") -> dict:
    return {
        "id": str(a.id),
        "admission_number": a.admission_number,
        "patient_id": str(a.patient_id),
        "patient_name": patient_name,
        "doctor_id": a.doctor_id,
        "ward": a.ward,
        "bed_number": a.bed_number,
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


async def _next_number(db: AsyncSession, org_id: uuid.UUID, model, col_name: str, prefix: str) -> str:
    result = await db.execute(
        select(func.count()).select_from(model).where(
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
        name=body["name"],
        age=body.get("age"),
        gender=body.get("gender"),
        phone=body.get("phone"),
        address=body.get("address"),
        blood_group=body.get("blood_group"),
        emergency_contact=body.get("emergency_contact"),
        emergency_phone=body.get("emergency_phone"),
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
        select(Patient).where(Patient.id == uuid.UUID(patient_id), Patient.organization_id == current_user.organization_id)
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
        select(Patient).where(Patient.id == uuid.UUID(patient_id), Patient.organization_id == current_user.organization_id)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Patient not found")
    for field in ["name", "age", "gender", "phone", "address", "blood_group", "emergency_contact", "emergency_phone"]:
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
    q = select(OPDVisit, Patient.name).join(Patient, OPDVisit.patient_id == Patient.id).where(
        OPDVisit.organization_id == current_user.organization_id,
        OPDVisit.is_deleted == False,
    ).order_by(OPDVisit.created_at.desc())
    result = await db.execute(q)
    rows = result.all()
    return [_opd_dict(v, pname) for v, pname in rows]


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
        doctor_id=body.get("doctor_id"),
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
    # Get patient name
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
        select(OPDVisit).where(OPDVisit.id == uuid.UUID(visit_id), OPDVisit.organization_id == current_user.organization_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "OPD visit not found")
    for field in ["chief_complaint", "diagnosis", "prescription", "notes", "fee_amount", "status", "doctor_id"]:
        if field in body:
            setattr(v, field, body[field])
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
    q = select(IPDAdmission, Patient.name).join(Patient, IPDAdmission.patient_id == Patient.id).where(
        IPDAdmission.organization_id == current_user.organization_id,
        IPDAdmission.is_deleted == False,
    ).order_by(IPDAdmission.created_at.desc())
    result = await db.execute(q)
    rows = result.all()
    return [_ipd_dict(a, pname) for a, pname in rows]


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
        doctor_id=body.get("doctor_id"),
        ward=body.get("ward"),
        bed_number=body.get("bed_number"),
        admission_date=datetime.now(timezone.utc),
        diagnosis=body.get("diagnosis"),
        notes=body.get("notes"),
        daily_rate=float(body.get("daily_rate", 0)),
        total_charges=float(body.get("total_charges", 0)),
        status="admitted",
    )
    db.add(admission)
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
        select(IPDAdmission).where(IPDAdmission.id == uuid.UUID(admission_id), IPDAdmission.organization_id == current_user.organization_id)
    )
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, "IPD admission not found")
    for field in ["ward", "bed_number", "diagnosis", "notes", "daily_rate", "total_charges", "status", "doctor_id", "discharge_date"]:
        if field in body:
            setattr(a, field, body[field])
    if body.get("status") == "discharged" and not a.discharge_date:
        a.discharge_date = datetime.now(timezone.utc)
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
    q = select(LabTest, Patient.name).join(Patient, LabTest.patient_id == Patient.id).where(
        LabTest.organization_id == current_user.organization_id,
        LabTest.is_deleted == False,
    ).order_by(LabTest.created_at.desc())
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


# ── Summary ───────────────────────────────────────────────────────────────────

@router.get("/summary")
async def get_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    total_patients = (await db.execute(
        select(func.count()).select_from(Patient).where(Patient.organization_id == org_id, Patient.is_deleted == False)
    )).scalar() or 0

    opd_today = (await db.execute(
        select(func.count()).select_from(OPDVisit).where(
            OPDVisit.organization_id == org_id,
            OPDVisit.is_deleted == False,
            OPDVisit.visit_date >= today_start,
        )
    )).scalar() or 0

    ipd_admitted = (await db.execute(
        select(func.count()).select_from(IPDAdmission).where(
            IPDAdmission.organization_id == org_id,
            IPDAdmission.is_deleted == False,
            IPDAdmission.status == "admitted",
        )
    )).scalar() or 0

    lab_pending = (await db.execute(
        select(func.count()).select_from(LabTest).where(
            LabTest.organization_id == org_id,
            LabTest.is_deleted == False,
            LabTest.status == "pending",
        )
    )).scalar() or 0

    return {
        "total_patients": total_patients,
        "opd_today": opd_today,
        "ipd_admitted": ipd_admitted,
        "lab_pending": lab_pending,
    }
