from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Numeric, Integer, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid

from app.core.database import TenantModel


class Teacher(TenantModel):
    __tablename__ = "school_teachers"

    teacher_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(200))
    qualification: Mapped[str | None] = mapped_column(String(200))
    join_date: Mapped[date | None] = mapped_column(Date)
    salary: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    status: Mapped[str] = mapped_column(String(20), default="active")


class SchoolClass(TenantModel):
    __tablename__ = "school_classes"

    name: Mapped[str] = mapped_column(String(50), nullable=False)
    section: Mapped[str | None] = mapped_column(String(20))
    class_teacher_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_teachers.id"), nullable=True
    )
    capacity: Mapped[int] = mapped_column(Integer, default=40)


class Student(TenantModel):
    __tablename__ = "school_students"

    student_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    father_name: Mapped[str | None] = mapped_column(String(255))
    class_name: Mapped[str | None] = mapped_column(String(50))
    section: Mapped[str | None] = mapped_column(String(20))
    dob: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(String(10))
    phone: Mapped[str | None] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(Text)
    admission_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="active")
    class_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_classes.id"), nullable=True
    )
    roll_number: Mapped[str | None] = mapped_column(String(20))
    photo_url: Mapped[str | None] = mapped_column(String(500))

    fee_records: Mapped[list["FeeCollection"]] = relationship("FeeCollection", back_populates="student")
    attendance_records: Mapped[list["StudentAttendance"]] = relationship("StudentAttendance", back_populates="student")


class FeeCollection(TenantModel):
    __tablename__ = "school_fee_collections"

    receipt_number: Mapped[str] = mapped_column(String(20), nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_students.id"), nullable=False)
    month: Mapped[str] = mapped_column(String(50), nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    paid_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    balance: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    payment_date: Mapped[date | None] = mapped_column(Date)
    payment_method: Mapped[str | None] = mapped_column(String(50))
    status: Mapped[str] = mapped_column(String(20), default="unpaid")
    voucher_number: Mapped[str | None] = mapped_column(String(30))
    due_date: Mapped[date | None] = mapped_column(Date)
    fee_type: Mapped[str] = mapped_column(String(30), default="tuition")

    student: Mapped["Student"] = relationship("Student", back_populates="fee_records")


class StudentAttendance(TenantModel):
    __tablename__ = "school_attendance"

    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_students.id"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="present")
    notes: Mapped[str | None] = mapped_column(Text)

    student: Mapped["Student"] = relationship("Student", back_populates="attendance_records")


class TeacherPayroll(TenantModel):
    __tablename__ = "school_teacher_payroll"

    teacher_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_teachers.id"), nullable=False)
    month: Mapped[str] = mapped_column(String(20), nullable=False)
    basic_salary: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    allowances: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    deductions: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    net_salary: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    payment_date: Mapped[date | None] = mapped_column(Date)
    payment_method: Mapped[str] = mapped_column(String(30), default="bank")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    notes: Mapped[str | None] = mapped_column(Text)


class Subject(TenantModel):
    __tablename__ = "school_subjects"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str | None] = mapped_column(String(20))
    class_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_classes.id"), nullable=True
    )
    teacher_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_teachers.id"), nullable=True
    )
    marks_total: Mapped[int] = mapped_column(Integer, default=100)
    passing_marks: Mapped[int] = mapped_column(Integer, default=40)


class TimetablePeriod(TenantModel):
    __tablename__ = "school_timetable"

    class_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_classes.id"), nullable=False)
    day: Mapped[str] = mapped_column(String(20), nullable=False)
    period_number: Mapped[int] = mapped_column(Integer, nullable=False)
    start_time: Mapped[str | None] = mapped_column(String(10))
    end_time: Mapped[str | None] = mapped_column(String(10))
    subject_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_subjects.id"), nullable=True
    )
    teacher_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_teachers.id"), nullable=True
    )


class Exam(TenantModel):
    __tablename__ = "school_exams"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    class_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("school_classes.id"), nullable=True
    )
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="upcoming")


class ExamResult(TenantModel):
    __tablename__ = "school_exam_results"

    exam_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_exams.id"), nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_students.id"), nullable=False)
    subject_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_subjects.id"), nullable=False)
    marks_obtained: Mapped[float] = mapped_column(Float, default=0)
    grade: Mapped[str | None] = mapped_column(String(5))
    remarks: Mapped[str | None] = mapped_column(String(200))
