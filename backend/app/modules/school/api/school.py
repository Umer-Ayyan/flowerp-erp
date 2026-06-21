from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from datetime import datetime, timezone, date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.school.models.school import Student, FeeCollection, StudentAttendance

router = APIRouter()


def _student_dict(s: Student) -> dict:
    return {
        "id": str(s.id),
        "student_number": s.student_number,
        "name": s.name,
        "father_name": s.father_name,
        "class_name": s.class_name,
        "section": s.section,
        "dob": s.dob.isoformat() if s.dob else None,
        "gender": s.gender,
        "phone": s.phone,
        "address": s.address,
        "admission_date": s.admission_date.isoformat() if s.admission_date else None,
        "status": s.status,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


def _fee_dict(f: FeeCollection, student_name: str = "") -> dict:
    return {
        "id": str(f.id),
        "receipt_number": f.receipt_number,
        "student_id": str(f.student_id),
        "student_name": student_name,
        "month": f.month,
        "amount": f.amount,
        "paid_amount": f.paid_amount,
        "discount": f.discount,
        "balance": f.balance,
        "payment_date": f.payment_date.isoformat() if f.payment_date else None,
        "payment_method": f.payment_method,
        "status": f.status,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


def _att_dict(a: StudentAttendance, student_name: str = "") -> dict:
    return {
        "id": str(a.id),
        "student_id": str(a.student_id),
        "student_name": student_name,
        "date": a.date.isoformat() if a.date else None,
        "status": a.status,
        "notes": a.notes,
    }


async def _next_number(db: AsyncSession, org_id: uuid.UUID, model, prefix: str) -> str:
    result = await db.execute(
        select(func.count()).select_from(model).where(
            model.organization_id == org_id,
            model.is_deleted == False,
        )
    )
    count = result.scalar() or 0
    return f"{prefix}-{str(count + 1).zfill(5)}"


# ── Students ──────────────────────────────────────────────────────────────────

@router.get("/students")
async def list_students(
    search: str | None = None,
    class_name: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Student).where(
        Student.organization_id == current_user.organization_id,
        Student.is_deleted == False,
    )
    if search:
        q = q.where(Student.name.ilike(f"%{search}%"))
    if class_name:
        q = q.where(Student.class_name == class_name)
    q = q.order_by(Student.created_at.desc())
    result = await db.execute(q)
    students = result.scalars().all()
    return [_student_dict(s) for s in students]


@router.post("/students")
async def create_student(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Student, "STU")
    student = Student(
        organization_id=current_user.organization_id,
        student_number=number,
        name=body["name"],
        father_name=body.get("father_name"),
        class_name=body.get("class_name"),
        section=body.get("section"),
        dob=date.fromisoformat(body["dob"]) if body.get("dob") else None,
        gender=body.get("gender"),
        phone=body.get("phone"),
        address=body.get("address"),
        admission_date=date.today(),
        status=body.get("status", "active"),
    )
    db.add(student)
    await db.commit()
    await db.refresh(student)
    return _student_dict(student)


@router.get("/students/{student_id}")
async def get_student(
    student_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Student).where(Student.id == uuid.UUID(student_id), Student.organization_id == current_user.organization_id)
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Student not found")
    return _student_dict(s)


@router.put("/students/{student_id}")
async def update_student(
    student_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Student).where(Student.id == uuid.UUID(student_id), Student.organization_id == current_user.organization_id)
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Student not found")
    for field in ["name", "father_name", "class_name", "section", "gender", "phone", "address", "status"]:
        if field in body:
            setattr(s, field, body[field])
    if "dob" in body and body["dob"]:
        s.dob = date.fromisoformat(body["dob"])
    await db.commit()
    await db.refresh(s)
    return _student_dict(s)


# ── Fees ──────────────────────────────────────────────────────────────────────

@router.get("/fees")
async def list_fees(
    student_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(FeeCollection, Student.name).join(Student, FeeCollection.student_id == Student.id).where(
        FeeCollection.organization_id == current_user.organization_id,
        FeeCollection.is_deleted == False,
    )
    if student_id:
        q = q.where(FeeCollection.student_id == uuid.UUID(student_id))
    q = q.order_by(FeeCollection.created_at.desc())
    result = await db.execute(q)
    rows = result.all()
    return [_fee_dict(f, sname) for f, sname in rows]


@router.post("/fees")
async def create_fee(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, FeeCollection, "RCP")
    amount = float(body.get("amount", 0))
    paid_amount = float(body.get("paid_amount", amount))
    discount = float(body.get("discount", 0))
    balance = amount - paid_amount - discount

    status = "paid" if balance <= 0 else "partial" if paid_amount > 0 else "unpaid"

    fee = FeeCollection(
        organization_id=current_user.organization_id,
        receipt_number=number,
        student_id=uuid.UUID(body["student_id"]),
        month=body["month"],
        amount=amount,
        paid_amount=paid_amount,
        discount=discount,
        balance=max(0, balance),
        payment_date=date.today(),
        payment_method=body.get("payment_method", "cash"),
        status=status,
    )
    db.add(fee)
    await db.commit()
    await db.refresh(fee)
    s_result = await db.execute(select(Student).where(Student.id == fee.student_id))
    student = s_result.scalar_one_or_none()
    return _fee_dict(fee, student.name if student else "")


@router.get("/fees/defaulters")
async def list_defaulters(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(FeeCollection, Student.name).join(Student, FeeCollection.student_id == Student.id).where(
        FeeCollection.organization_id == current_user.organization_id,
        FeeCollection.is_deleted == False,
        FeeCollection.status.in_(["unpaid", "partial"]),
    ).order_by(FeeCollection.created_at.desc())
    result = await db.execute(q)
    rows = result.all()
    return [_fee_dict(f, sname) for f, sname in rows]


# ── Attendance ────────────────────────────────────────────────────────────────

@router.post("/attendance")
async def bulk_attendance(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Body: { date: "YYYY-MM-DD", records: [{student_id, status, notes?}] }"""
    att_date = date.fromisoformat(body["date"])
    records = body.get("records", [])
    created = []
    for rec in records:
        sid = uuid.UUID(rec["student_id"])
        # Upsert: delete existing record for same student+date
        existing = await db.execute(
            select(StudentAttendance).where(
                StudentAttendance.student_id == sid,
                StudentAttendance.date == att_date,
                StudentAttendance.organization_id == current_user.organization_id,
            )
        )
        existing_row = existing.scalar_one_or_none()
        if existing_row:
            existing_row.status = rec.get("status", "present")
            existing_row.notes = rec.get("notes")
        else:
            att = StudentAttendance(
                organization_id=current_user.organization_id,
                student_id=sid,
                date=att_date,
                status=rec.get("status", "present"),
                notes=rec.get("notes"),
            )
            db.add(att)
            created.append(att)
    await db.commit()
    return {"saved": len(records)}


@router.get("/attendance")
async def get_attendance(
    att_date: str | None = None,
    student_id: str | None = None,
    class_name: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(StudentAttendance, Student.name).join(Student, StudentAttendance.student_id == Student.id).where(
        StudentAttendance.organization_id == current_user.organization_id,
        StudentAttendance.is_deleted == False,
    )
    if att_date:
        q = q.where(StudentAttendance.date == date.fromisoformat(att_date))
    if student_id:
        q = q.where(StudentAttendance.student_id == uuid.UUID(student_id))
    if class_name:
        q = q.where(Student.class_name == class_name)
    q = q.order_by(StudentAttendance.date.desc())
    result = await db.execute(q)
    rows = result.all()
    return [_att_dict(a, sname) for a, sname in rows]


# ── Summary ───────────────────────────────────────────────────────────────────

@router.get("/summary")
async def get_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    today = date.today()

    total_students = (await db.execute(
        select(func.count()).select_from(Student).where(
            Student.organization_id == org_id,
            Student.is_deleted == False,
            Student.status == "active",
        )
    )).scalar() or 0

    # Fees this month
    month_str = today.strftime("%B %Y")
    fees_this_month = (await db.execute(
        select(func.sum(FeeCollection.paid_amount)).where(
            FeeCollection.organization_id == org_id,
            FeeCollection.is_deleted == False,
            FeeCollection.month == month_str,
        )
    )).scalar() or 0

    # Attendance today
    att_today = (await db.execute(
        select(func.count()).select_from(StudentAttendance).where(
            StudentAttendance.organization_id == org_id,
            StudentAttendance.is_deleted == False,
            StudentAttendance.date == today,
        )
    )).scalar() or 0

    att_present = (await db.execute(
        select(func.count()).select_from(StudentAttendance).where(
            StudentAttendance.organization_id == org_id,
            StudentAttendance.is_deleted == False,
            StudentAttendance.date == today,
            StudentAttendance.status == "present",
        )
    )).scalar() or 0

    attendance_pct = round((att_present / att_today * 100), 1) if att_today > 0 else 0

    return {
        "total_students": total_students,
        "fees_this_month": fees_this_month,
        "attendance_today_pct": attendance_pct,
        "attendance_today_count": att_today,
        "attendance_present": att_present,
    }
