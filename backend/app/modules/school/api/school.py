from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import date
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User
from app.modules.school.models.school import (
    Student,
    FeeCollection,
    StudentAttendance,
    Teacher,
    SchoolClass,
    TeacherPayroll,
    Subject,
    TimetablePeriod,
    Exam,
    ExamResult,
)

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
        "class_id": str(s.class_id) if s.class_id else None,
        "roll_number": s.roll_number,
        "photo_url": s.photo_url,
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
        "voucher_number": f.voucher_number,
        "due_date": f.due_date.isoformat() if f.due_date else None,
        "fee_type": f.fee_type,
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


def _teacher_dict(t: Teacher) -> dict:
    return {
        "id": str(t.id),
        "teacher_number": t.teacher_number,
        "name": t.name,
        "subject": t.subject,
        "phone": t.phone,
        "email": t.email,
        "qualification": t.qualification,
        "join_date": t.join_date.isoformat() if t.join_date else None,
        "salary": t.salary,
        "status": t.status,
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }


def _class_dict(c: SchoolClass, teacher_name: str = "") -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "section": c.section,
        "class_teacher_id": str(c.class_teacher_id) if c.class_teacher_id else None,
        "teacher_name": teacher_name,
        "capacity": c.capacity,
    }


def _payroll_dict(p: TeacherPayroll, teacher_name: str = "") -> dict:
    return {
        "id": str(p.id),
        "teacher_id": str(p.teacher_id),
        "teacher_name": teacher_name,
        "month": p.month,
        "basic_salary": p.basic_salary,
        "allowances": p.allowances,
        "deductions": p.deductions,
        "net_salary": p.net_salary,
        "payment_date": p.payment_date.isoformat() if p.payment_date else None,
        "payment_method": p.payment_method,
        "status": p.status,
        "notes": p.notes,
    }


def _subject_dict(s: Subject) -> dict:
    return {
        "id": str(s.id),
        "name": s.name,
        "code": s.code,
        "class_id": str(s.class_id) if s.class_id else None,
        "teacher_id": str(s.teacher_id) if s.teacher_id else None,
        "marks_total": s.marks_total,
        "passing_marks": s.passing_marks,
    }


def _period_dict(p: TimetablePeriod) -> dict:
    return {
        "id": str(p.id),
        "class_id": str(p.class_id),
        "day": p.day,
        "period_number": p.period_number,
        "start_time": p.start_time,
        "end_time": p.end_time,
        "subject_id": str(p.subject_id) if p.subject_id else None,
        "teacher_id": str(p.teacher_id) if p.teacher_id else None,
    }


def _exam_dict(e: Exam) -> dict:
    return {
        "id": str(e.id),
        "name": e.name,
        "class_id": str(e.class_id) if e.class_id else None,
        "start_date": e.start_date.isoformat() if e.start_date else None,
        "end_date": e.end_date.isoformat() if e.end_date else None,
        "status": e.status,
    }


def _result_dict(r: ExamResult, student_name: str = "", subject_name: str = "") -> dict:
    return {
        "id": str(r.id),
        "exam_id": str(r.exam_id),
        "student_id": str(r.student_id),
        "student_name": student_name,
        "subject_id": str(r.subject_id),
        "subject_name": subject_name,
        "marks_obtained": r.marks_obtained,
        "grade": r.grade,
        "remarks": r.remarks,
    }


async def _next_number(db: AsyncSession, org_id: uuid.UUID, model, prefix: str) -> str:
    result = await db.execute(
        select(func.count())
        .select_from(model)
        .where(
            model.organization_id == org_id,
            model.is_deleted == False,
        )
    )
    count = result.scalar() or 0
    return f"{prefix}-{str(count + 1).zfill(5)}"


def _calc_grade(marks: float, total: float = 100) -> str:
    pct = (marks / total * 100) if total > 0 else 0
    if pct >= 90:
        return "A+"
    if pct >= 80:
        return "A"
    if pct >= 70:
        return "B"
    if pct >= 60:
        return "C"
    if pct >= 50:
        return "D"
    return "F"


# ── Students ──────────────────────────────────────────────────────────────────


@router.get("/students")
async def list_students(
    search: str | None = None,
    class_name: str | None = None,
    class_id: str | None = None,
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
    if class_id:
        q = q.where(Student.class_id == uuid.UUID(class_id))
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
        class_id=uuid.UUID(body["class_id"]) if body.get("class_id") else None,
        roll_number=body.get("roll_number"),
        photo_url=body.get("photo_url"),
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
        select(Student).where(
            Student.id == uuid.UUID(student_id), Student.organization_id == current_user.organization_id
        )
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
        select(Student).where(
            Student.id == uuid.UUID(student_id), Student.organization_id == current_user.organization_id
        )
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Student not found")
    for field in [
        "name",
        "father_name",
        "class_name",
        "section",
        "gender",
        "phone",
        "address",
        "status",
        "roll_number",
        "photo_url",
    ]:
        if field in body:
            setattr(s, field, body[field])
    if "dob" in body and body["dob"]:
        s.dob = date.fromisoformat(body["dob"])
    if "class_id" in body:
        s.class_id = uuid.UUID(body["class_id"]) if body["class_id"] else None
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
    q = (
        select(FeeCollection, Student.name)
        .join(Student, FeeCollection.student_id == Student.id)
        .where(
            FeeCollection.organization_id == current_user.organization_id,
            FeeCollection.is_deleted == False,
        )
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
        fee_type=body.get("fee_type", "tuition"),
        due_date=date.fromisoformat(body["due_date"]) if body.get("due_date") else None,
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
    q = (
        select(FeeCollection, Student.name)
        .join(Student, FeeCollection.student_id == Student.id)
        .where(
            FeeCollection.organization_id == current_user.organization_id,
            FeeCollection.is_deleted == False,
            FeeCollection.status.in_(["unpaid", "partial"]),
        )
        .order_by(FeeCollection.created_at.desc())
    )
    result = await db.execute(q)
    rows = result.all()
    return [_fee_dict(f, sname) for f, sname in rows]


@router.post("/fees/generate-vouchers")
async def generate_vouchers(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate monthly fee vouchers for all students in a class."""
    class_id = body.get("class_id")
    month = body["month"]
    amount = float(body.get("amount", 0))
    due_date = date.fromisoformat(body["due_date"]) if body.get("due_date") else None
    fee_type = body.get("fee_type", "tuition")

    q = select(Student).where(
        Student.organization_id == current_user.organization_id,
        Student.is_deleted == False,
        Student.status == "active",
    )
    if class_id:
        q = q.where(Student.class_id == uuid.UUID(class_id))
    result = await db.execute(q)
    students = result.scalars().all()

    created = []
    for student in students:
        # Get voucher number
        vch_count = (
            await db.execute(
                select(func.count())
                .select_from(FeeCollection)
                .where(
                    FeeCollection.organization_id == current_user.organization_id,
                    FeeCollection.is_deleted == False,
                )
            )
        ).scalar() or 0
        voucher_number = f"FEE-VCH-{str(vch_count + len(created) + 1).zfill(5)}"
        receipt_num = f"RCP-{str(vch_count + len(created) + 1).zfill(5)}"

        fee = FeeCollection(
            organization_id=current_user.organization_id,
            receipt_number=receipt_num,
            voucher_number=voucher_number,
            student_id=student.id,
            month=month,
            amount=amount,
            paid_amount=0,
            discount=0,
            balance=amount,
            status="unpaid",
            fee_type=fee_type,
            due_date=due_date,
        )
        db.add(fee)
        created.append(fee)

    await db.commit()
    return {"generated": len(created)}


@router.get("/fees/{fee_id}/voucher")
async def get_fee_voucher(
    fee_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FeeCollection, Student)
        .join(Student, FeeCollection.student_id == Student.id)
        .where(
            FeeCollection.id == uuid.UUID(fee_id),
            FeeCollection.organization_id == current_user.organization_id,
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(404, "Fee record not found")
    f, s = row
    return {
        **_fee_dict(f, s.name),
        "student_roll_number": s.roll_number,
        "student_class": s.class_name,
        "student_section": s.section,
        "father_name": s.father_name,
    }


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
    q = (
        select(StudentAttendance, Student.name)
        .join(Student, StudentAttendance.student_id == Student.id)
        .where(
            StudentAttendance.organization_id == current_user.organization_id,
            StudentAttendance.is_deleted == False,
        )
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


# ── Classes ───────────────────────────────────────────────────────────────────


@router.get("/classes")
async def list_classes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(SchoolClass, Teacher.name)
        .outerjoin(Teacher, SchoolClass.class_teacher_id == Teacher.id)
        .where(
            SchoolClass.organization_id == current_user.organization_id,
            SchoolClass.is_deleted == False,
        )
        .order_by(SchoolClass.name)
    )
    result = await db.execute(q)
    rows = result.all()
    return [_class_dict(c, tname or "") for c, tname in rows]


@router.post("/classes")
async def create_class(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cls = SchoolClass(
        organization_id=current_user.organization_id,
        name=body["name"],
        section=body.get("section"),
        class_teacher_id=uuid.UUID(body["class_teacher_id"]) if body.get("class_teacher_id") else None,
        capacity=int(body.get("capacity", 40)),
    )
    db.add(cls)
    await db.commit()
    await db.refresh(cls)
    return _class_dict(cls)


@router.put("/classes/{class_id}")
async def update_class(
    class_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SchoolClass).where(
            SchoolClass.id == uuid.UUID(class_id), SchoolClass.organization_id == current_user.organization_id
        )
    )
    cls = result.scalar_one_or_none()
    if not cls:
        raise HTTPException(404, "Class not found")
    for field in ["name", "section", "capacity"]:
        if field in body:
            setattr(cls, field, body[field])
    if "class_teacher_id" in body:
        cls.class_teacher_id = uuid.UUID(body["class_teacher_id"]) if body["class_teacher_id"] else None
    await db.commit()
    await db.refresh(cls)
    return _class_dict(cls)


# ── Teachers ──────────────────────────────────────────────────────────────────


@router.get("/teachers")
async def list_teachers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Teacher)
        .where(
            Teacher.organization_id == current_user.organization_id,
            Teacher.is_deleted == False,
        )
        .order_by(Teacher.name)
    )
    result = await db.execute(q)
    return [_teacher_dict(t) for t in result.scalars().all()]


@router.post("/teachers")
async def create_teacher(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = await _next_number(db, current_user.organization_id, Teacher, "TCH")
    teacher = Teacher(
        organization_id=current_user.organization_id,
        teacher_number=number,
        name=body["name"],
        subject=body.get("subject"),
        phone=body.get("phone"),
        email=body.get("email"),
        qualification=body.get("qualification"),
        join_date=date.fromisoformat(body["join_date"]) if body.get("join_date") else None,
        salary=float(body.get("salary", 0)),
        status=body.get("status", "active"),
    )
    db.add(teacher)
    await db.commit()
    await db.refresh(teacher)
    return _teacher_dict(teacher)


@router.get("/teachers/{teacher_id}")
async def get_teacher(
    teacher_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Teacher).where(
            Teacher.id == uuid.UUID(teacher_id), Teacher.organization_id == current_user.organization_id
        )
    )
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Teacher not found")
    return _teacher_dict(t)


@router.put("/teachers/{teacher_id}")
async def update_teacher(
    teacher_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Teacher).where(
            Teacher.id == uuid.UUID(teacher_id), Teacher.organization_id == current_user.organization_id
        )
    )
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(404, "Teacher not found")
    for field in ["name", "subject", "phone", "email", "qualification", "status"]:
        if field in body:
            setattr(t, field, body[field])
    if "salary" in body:
        t.salary = float(body["salary"])
    if "join_date" in body and body["join_date"]:
        t.join_date = date.fromisoformat(body["join_date"])
    await db.commit()
    await db.refresh(t)
    return _teacher_dict(t)


# ── Teacher Payroll ───────────────────────────────────────────────────────────


@router.get("/payroll")
async def list_payroll(
    month: str | None = None,
    teacher_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(TeacherPayroll, Teacher.name)
        .join(Teacher, TeacherPayroll.teacher_id == Teacher.id)
        .where(
            TeacherPayroll.organization_id == current_user.organization_id,
            TeacherPayroll.is_deleted == False,
        )
    )
    if month:
        q = q.where(TeacherPayroll.month == month)
    if teacher_id:
        q = q.where(TeacherPayroll.teacher_id == uuid.UUID(teacher_id))
    q = q.order_by(TeacherPayroll.created_at.desc())
    result = await db.execute(q)
    return [_payroll_dict(p, tname) for p, tname in result.all()]


@router.post("/payroll")
async def create_payroll(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    teacher_id = uuid.UUID(body["teacher_id"])
    # Auto-fill basic_salary from teacher
    t_result = await db.execute(select(Teacher).where(Teacher.id == teacher_id))
    teacher = t_result.scalar_one_or_none()
    basic = float(body.get("basic_salary", teacher.salary if teacher else 0))
    allowances = float(body.get("allowances", 0))
    deductions = float(body.get("deductions", 0))
    net = basic + allowances - deductions

    payroll = TeacherPayroll(
        organization_id=current_user.organization_id,
        teacher_id=teacher_id,
        month=body["month"],
        basic_salary=basic,
        allowances=allowances,
        deductions=deductions,
        net_salary=net,
        payment_method=body.get("payment_method", "bank"),
        status="pending",
        notes=body.get("notes"),
    )
    db.add(payroll)
    await db.commit()
    await db.refresh(payroll)
    return _payroll_dict(payroll, teacher.name if teacher else "")


@router.put("/payroll/{payroll_id}/pay")
async def mark_payroll_paid(
    payroll_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TeacherPayroll).where(
            TeacherPayroll.id == uuid.UUID(payroll_id), TeacherPayroll.organization_id == current_user.organization_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Payroll record not found")
    p.status = "paid"
    p.payment_date = date.today()
    if body.get("payment_method"):
        p.payment_method = body["payment_method"]
    await db.commit()
    await db.refresh(p)
    t_result = await db.execute(select(Teacher).where(Teacher.id == p.teacher_id))
    teacher = t_result.scalar_one_or_none()
    return _payroll_dict(p, teacher.name if teacher else "")


# ── Subjects ──────────────────────────────────────────────────────────────────


@router.get("/subjects")
async def list_subjects(
    class_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Subject).where(
        Subject.organization_id == current_user.organization_id,
        Subject.is_deleted == False,
    )
    if class_id:
        q = q.where(Subject.class_id == uuid.UUID(class_id))
    result = await db.execute(q)
    return [_subject_dict(s) for s in result.scalars().all()]


@router.post("/subjects")
async def create_subject(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subj = Subject(
        organization_id=current_user.organization_id,
        name=body["name"],
        code=body.get("code"),
        class_id=uuid.UUID(body["class_id"]) if body.get("class_id") else None,
        teacher_id=uuid.UUID(body["teacher_id"]) if body.get("teacher_id") else None,
        marks_total=int(body.get("marks_total", 100)),
        passing_marks=int(body.get("passing_marks", 40)),
    )
    db.add(subj)
    await db.commit()
    await db.refresh(subj)
    return _subject_dict(subj)


@router.put("/subjects/{subject_id}")
async def update_subject(
    subject_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Subject).where(
            Subject.id == uuid.UUID(subject_id), Subject.organization_id == current_user.organization_id
        )
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Subject not found")
    for field in ["name", "code", "marks_total", "passing_marks"]:
        if field in body:
            setattr(s, field, body[field])
    if "class_id" in body:
        s.class_id = uuid.UUID(body["class_id"]) if body["class_id"] else None
    if "teacher_id" in body:
        s.teacher_id = uuid.UUID(body["teacher_id"]) if body["teacher_id"] else None
    await db.commit()
    await db.refresh(s)
    return _subject_dict(s)


# ── Timetable ─────────────────────────────────────────────────────────────────


@router.get("/timetable")
async def get_timetable(
    class_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(TimetablePeriod, Subject.name, Teacher.name)
        .outerjoin(Subject, TimetablePeriod.subject_id == Subject.id)
        .outerjoin(Teacher, TimetablePeriod.teacher_id == Teacher.id)
        .where(
            TimetablePeriod.organization_id == current_user.organization_id,
            TimetablePeriod.is_deleted == False,
            TimetablePeriod.class_id == uuid.UUID(class_id),
        )
        .order_by(TimetablePeriod.day, TimetablePeriod.period_number)
    )
    result = await db.execute(q)
    rows = result.all()
    return [{**_period_dict(p), "subject_name": sname or "", "teacher_name": tname or ""} for p, sname, tname in rows]


@router.post("/timetable")
async def upsert_timetable(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add or update a timetable period (upsert by class+day+period_number)."""
    class_id = uuid.UUID(body["class_id"])
    day = body["day"]
    period_number = int(body["period_number"])

    existing = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.organization_id == current_user.organization_id,
            TimetablePeriod.class_id == class_id,
            TimetablePeriod.day == day,
            TimetablePeriod.period_number == period_number,
            TimetablePeriod.is_deleted == False,
        )
    )
    period = existing.scalar_one_or_none()
    if period:
        period.subject_id = uuid.UUID(body["subject_id"]) if body.get("subject_id") else None
        period.teacher_id = uuid.UUID(body["teacher_id"]) if body.get("teacher_id") else None
        period.start_time = body.get("start_time")
        period.end_time = body.get("end_time")
    else:
        period = TimetablePeriod(
            organization_id=current_user.organization_id,
            class_id=class_id,
            day=day,
            period_number=period_number,
            start_time=body.get("start_time"),
            end_time=body.get("end_time"),
            subject_id=uuid.UUID(body["subject_id"]) if body.get("subject_id") else None,
            teacher_id=uuid.UUID(body["teacher_id"]) if body.get("teacher_id") else None,
        )
        db.add(period)
    await db.commit()
    await db.refresh(period)
    return _period_dict(period)


@router.delete("/timetable/{period_id}")
async def delete_timetable_period(
    period_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.id == uuid.UUID(period_id), TimetablePeriod.organization_id == current_user.organization_id
        )
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Period not found")
    p.is_deleted = True
    await db.commit()
    return {"deleted": True}


# ── Exams ─────────────────────────────────────────────────────────────────────


@router.get("/exams")
async def list_exams(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Exam)
        .where(
            Exam.organization_id == current_user.organization_id,
            Exam.is_deleted == False,
        )
        .order_by(Exam.start_date.desc())
    )
    result = await db.execute(q)
    return [_exam_dict(e) for e in result.scalars().all()]


@router.post("/exams")
async def create_exam(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    exam = Exam(
        organization_id=current_user.organization_id,
        name=body["name"],
        class_id=uuid.UUID(body["class_id"]) if body.get("class_id") else None,
        start_date=date.fromisoformat(body["start_date"]) if body.get("start_date") else None,
        end_date=date.fromisoformat(body["end_date"]) if body.get("end_date") else None,
        status=body.get("status", "upcoming"),
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return _exam_dict(exam)


@router.get("/exams/{exam_id}/results")
async def get_exam_results(
    exam_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(ExamResult, Student.name, Subject.name)
        .join(Student, ExamResult.student_id == Student.id)
        .join(Subject, ExamResult.subject_id == Subject.id)
        .where(
            ExamResult.organization_id == current_user.organization_id,
            ExamResult.exam_id == uuid.UUID(exam_id),
            ExamResult.is_deleted == False,
        )
        .order_by(Student.name)
    )
    result = await db.execute(q)
    return [_result_dict(r, sname, subjname) for r, sname, subjname in result.all()]


@router.post("/exams/{exam_id}/results")
async def save_exam_results(
    exam_id: str,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Bulk save results. Body: {results: [{student_id, subject_id, marks_obtained}]}"""
    eid = uuid.UUID(exam_id)
    results_data = body.get("results", [])

    # Get subject total marks for grade calc
    subject_ids = list({r["subject_id"] for r in results_data})
    subj_map: dict[str, Subject] = {}
    if subject_ids:
        subj_result = await db.execute(select(Subject).where(Subject.id.in_([uuid.UUID(s) for s in subject_ids])))
        for s in subj_result.scalars().all():
            subj_map[str(s.id)] = s

    saved = 0
    for row in results_data:
        sid = uuid.UUID(row["student_id"])
        subj_id = uuid.UUID(row["subject_id"])
        marks = float(row.get("marks_obtained", 0))
        subj = subj_map.get(row["subject_id"])
        grade = _calc_grade(marks, subj.marks_total if subj else 100)

        existing = await db.execute(
            select(ExamResult).where(
                ExamResult.exam_id == eid,
                ExamResult.student_id == sid,
                ExamResult.subject_id == subj_id,
                ExamResult.organization_id == current_user.organization_id,
            )
        )
        er = existing.scalar_one_or_none()
        if er:
            er.marks_obtained = marks
            er.grade = grade
            er.remarks = row.get("remarks")
        else:
            er = ExamResult(
                organization_id=current_user.organization_id,
                exam_id=eid,
                student_id=sid,
                subject_id=subj_id,
                marks_obtained=marks,
                grade=grade,
                remarks=row.get("remarks"),
            )
            db.add(er)
        saved += 1

    await db.commit()
    return {"saved": saved}


# ── Summary ───────────────────────────────────────────────────────────────────


@router.get("/summary")
async def get_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    org_id = current_user.organization_id
    today = date.today()

    total_students = (
        await db.execute(
            select(func.count())
            .select_from(Student)
            .where(
                Student.organization_id == org_id,
                Student.is_deleted == False,
                Student.status == "active",
            )
        )
    ).scalar() or 0

    month_str = today.strftime("%B %Y")
    fees_this_month = (
        await db.execute(
            select(func.sum(FeeCollection.paid_amount)).where(
                FeeCollection.organization_id == org_id,
                FeeCollection.is_deleted == False,
                FeeCollection.month == month_str,
            )
        )
    ).scalar() or 0

    att_today = (
        await db.execute(
            select(func.count())
            .select_from(StudentAttendance)
            .where(
                StudentAttendance.organization_id == org_id,
                StudentAttendance.is_deleted == False,
                StudentAttendance.date == today,
            )
        )
    ).scalar() or 0

    att_present = (
        await db.execute(
            select(func.count())
            .select_from(StudentAttendance)
            .where(
                StudentAttendance.organization_id == org_id,
                StudentAttendance.is_deleted == False,
                StudentAttendance.date == today,
                StudentAttendance.status == "present",
            )
        )
    ).scalar() or 0

    attendance_pct = round((att_present / att_today * 100), 1) if att_today > 0 else 0

    total_teachers = (
        await db.execute(
            select(func.count())
            .select_from(Teacher)
            .where(
                Teacher.organization_id == org_id,
                Teacher.is_deleted == False,
                Teacher.status == "active",
            )
        )
    ).scalar() or 0

    payroll_this_month = (
        await db.execute(
            select(func.sum(TeacherPayroll.net_salary)).where(
                TeacherPayroll.organization_id == org_id,
                TeacherPayroll.is_deleted == False,
                TeacherPayroll.month == month_str,
                TeacherPayroll.status == "paid",
            )
        )
    ).scalar() or 0

    exams_upcoming = (
        await db.execute(
            select(func.count())
            .select_from(Exam)
            .where(
                Exam.organization_id == org_id,
                Exam.is_deleted == False,
                Exam.status == "upcoming",
            )
        )
    ).scalar() or 0

    return {
        "total_students": total_students,
        "fees_this_month": fees_this_month,
        "attendance_today_pct": attendance_pct,
        "attendance_today_count": att_today,
        "attendance_present": att_present,
        "total_teachers": total_teachers,
        "payroll_this_month": payroll_this_month,
        "exams_upcoming": exams_upcoming,
    }


# ─────────────────────────────────────────────────────────────────────────────
# FEE VOUCHER TEMPLATE  (upload design → map fields → generate PDF)
# ─────────────────────────────────────────────────────────────────────────────
from fastapi import UploadFile, File, Form
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Any
import base64
import io
from app.modules.school.models.voucher_template import FeeVoucherTemplate


class SaveMappingsBody(BaseModel):
    name: str
    field_mappings: dict[str, Any]
    copy_labels: list[str] = ["School Copy", "Bank Copy", "Parent Copy"]
    notes: str | None = None


@router.get("/voucher-templates")
async def list_voucher_templates(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        (
            await db.execute(
                select(FeeVoucherTemplate)
                .where(
                    FeeVoucherTemplate.organization_id == current_user.organization_id,
                    FeeVoucherTemplate.is_deleted == False,
                )
                .order_by(FeeVoucherTemplate.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    return [
        {
            "id": str(r.id),
            "name": r.name,
            "is_active": r.is_active,
            "image_width": r.image_width,
            "image_height": r.image_height,
            "copy_labels": r.copy_labels,
            "notes": r.notes,
            "has_image": bool(r.template_image),
            "field_count": len(r.field_mappings or {}),
        }
        for r in rows
    ]


@router.post("/voucher-templates/upload-image")
async def upload_template_image(
    file: UploadFile = File(...),
    name: str = Form(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from PIL import Image as PILImage

    data = await file.read()
    # Validate image
    try:
        img = PILImage.open(io.BytesIO(data))
        w, h = img.size
    except Exception:
        raise HTTPException(400, "Invalid image file")

    b64 = base64.b64encode(data).decode()
    tpl = FeeVoucherTemplate(
        organization_id=current_user.organization_id,
        name=name,
        template_image=b64,
        image_width=w,
        image_height=h,
        field_mappings={},
        copy_labels=["School Copy", "Bank Copy", "Parent Copy"],
    )
    db.add(tpl)
    await db.commit()
    await db.refresh(tpl)
    return {
        "id": str(tpl.id),
        "name": tpl.name,
        "image_width": w,
        "image_height": h,
        "image_data": f"data:{file.content_type};base64,{b64}",
    }


@router.get("/voucher-templates/{tpl_id}")
async def get_voucher_template(
    tpl_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tpl = (
        await db.execute(
            select(FeeVoucherTemplate).where(
                FeeVoucherTemplate.id == uuid.UUID(tpl_id),
                FeeVoucherTemplate.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not tpl:
        raise HTTPException(404)
    b64 = tpl.template_image or ""
    return {
        "id": str(tpl.id),
        "name": tpl.name,
        "is_active": tpl.is_active,
        "image_width": tpl.image_width,
        "image_height": tpl.image_height,
        "copy_labels": tpl.copy_labels or ["School Copy", "Bank Copy", "Parent Copy"],
        "field_mappings": tpl.field_mappings or {},
        "notes": tpl.notes,
        "image_data": f"data:image/png;base64,{b64}" if b64 else None,
    }


@router.put("/voucher-templates/{tpl_id}/mappings")
async def save_field_mappings(
    tpl_id: str,
    body: SaveMappingsBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tpl = (
        await db.execute(
            select(FeeVoucherTemplate).where(
                FeeVoucherTemplate.id == uuid.UUID(tpl_id),
                FeeVoucherTemplate.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not tpl:
        raise HTTPException(404)
    tpl.name = body.name
    tpl.field_mappings = body.field_mappings
    tpl.copy_labels = body.copy_labels
    tpl.notes = body.notes
    await db.commit()
    return {"ok": True}


@router.delete("/voucher-templates/{tpl_id}")
async def delete_voucher_template(
    tpl_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tpl = (
        await db.execute(
            select(FeeVoucherTemplate).where(
                FeeVoucherTemplate.id == uuid.UUID(tpl_id),
                FeeVoucherTemplate.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not tpl:
        raise HTTPException(404)
    tpl.is_deleted = True
    await db.commit()
    return {"ok": True}


@router.post("/voucher-templates/{tpl_id}/generate")
async def generate_fee_vouchers(
    tpl_id: str,
    body: dict,  # {"student_ids": [...], "month": "January 2025", "due_date": "2025-01-15", "fee_items": [...]}
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate a PDF with 3-copy fee vouchers for each student, using the uploaded template.
    body = {
      student_ids: [str, ...],
      month: "January 2025",
      due_date: "2025-01-15",
      fee_items: [{"label": "Tuition Fee", "amount": 5000}, ...],
      total_amount: 7000,
      fine: 0,
    }
    """
    from PIL import Image as PILImage, ImageDraw, ImageFont
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.lib.pagesizes import A4
    import io as _io

    tpl = (
        await db.execute(
            select(FeeVoucherTemplate).where(
                FeeVoucherTemplate.id == uuid.UUID(tpl_id),
                FeeVoucherTemplate.organization_id == current_user.organization_id,
            )
        )
    ).scalar_one_or_none()
    if not tpl or not tpl.template_image:
        raise HTTPException(400, "Template has no image uploaded")

    mappings: dict = tpl.field_mappings or {}
    copy_labels: list = tpl.copy_labels or ["School Copy", "Bank Copy", "Parent Copy"]

    student_ids = body.get("student_ids", [])
    students = []
    for sid in student_ids:
        s = (await db.execute(select(Student).where(Student.id == uuid.UUID(sid)))).scalar_one_or_none()
        if s:
            students.append(s)

    if not students:
        raise HTTPException(400, "No students found")

    # Decode template image
    tpl_bytes = base64.b64decode(tpl.template_image)
    tpl_img_orig = PILImage.open(_io.BytesIO(tpl_bytes)).convert("RGBA")
    tpl_w, tpl_h = tpl_img_orig.size

    # Try to load a font
    try:
        font_reg = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
        ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
        ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    except Exception:
        font_reg = ImageFont.load_default()

    def _draw_voucher(student: Student, copy_label: str) -> PILImage.Image:
        img = tpl_img_orig.copy()
        draw = ImageDraw.Draw(img)
        fee_items = body.get("fee_items", [])
        total = body.get("total_amount", 0)
        fine = body.get("fine", 0)

        data_map = {
            "voucher_no": f"FV-{student.student_number}-{body.get('month', '').replace(' ', '-')}",
            "student_name": student.name or "",
            "father_name": student.father_name or "",
            "class_section": f"{student.class_name or ''} {student.section or ''}".strip(),
            "roll_no": student.roll_number or "",
            "month": body.get("month", ""),
            "due_date": body.get("due_date", ""),
            "total_amount": f"PKR {total:,.0f}",
            "fine": f"PKR {fine:,.0f}" if fine else "—",
            "copy_label": copy_label,
        }
        # Add fee item lines
        for i, fi in enumerate(fee_items[:6]):
            data_map[f"fee_item_{i + 1}_label"] = fi.get("label", "")
            data_map[f"fee_item_{i + 1}_amount"] = f"PKR {fi.get('amount', 0):,.0f}"

        for field, cfg in mappings.items():
            text = data_map.get(field, "")
            if not text:
                continue
            x = int(cfg.get("x", 0) * tpl_w)
            y = int(cfg.get("y", 0) * tpl_h)
            fs = int(cfg.get("font_size", 14))
            bold = cfg.get("bold", False)
            color = cfg.get("color", "#000000")
            try:
                f = ImageFont.truetype(
                    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
                    if bold
                    else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                    fs,
                )
            except Exception:
                f = font_reg
            draw.text((x, y), text, fill=color, font=f)
        return img.convert("RGB")

    # Build PDF — one page per student, 3 copies side by side (landscape A4) or stacked
    pdf_buf = _io.BytesIO()
    # Use A4 landscape for 3 side-by-side copies
    PAGE_W, PAGE_H = A4[1], A4[0]  # landscape
    c = rl_canvas.Canvas(pdf_buf, pagesize=(PAGE_W, PAGE_H))

    for student in students:
        # Draw 3 copies side by side
        copy_imgs = [_draw_voucher(student, lbl) for lbl in copy_labels]
        # Scale each copy to fit 1/3 of page width
        slot_w = PAGE_W / 3
        slot_h = PAGE_H
        for ci, cimg in enumerate(copy_imgs):
            img_w, img_h = cimg.size
            scale = min(slot_w / img_w, slot_h / img_h) * 0.96
            dw = img_w * scale
            dh = img_h * scale
            x_off = ci * slot_w + (slot_w - dw) / 2
            y_off = (slot_h - dh) / 2
            # Save copy img to bytes
            tmp = _io.BytesIO()
            cimg.save(tmp, format="PNG")
            tmp.seek(0)
            from reportlab.lib.utils import ImageReader

            c.drawImage(ImageReader(tmp), x_off, y_off, width=dw, height=dh)
            # Draw divider line
            if ci < 2:
                c.setStrokeColorRGB(0.7, 0.7, 0.7)
                c.setDash(4, 4)
                c.line((ci + 1) * slot_w, 10, (ci + 1) * slot_w, PAGE_H - 10)
                c.setDash()
        c.showPage()

    c.save()
    pdf_buf.seek(0)

    return StreamingResponse(
        pdf_buf, media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=fee-vouchers.pdf"}
    )
