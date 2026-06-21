from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Integer, Boolean, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid

from app.core.database import TenantModel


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

    fee_records: Mapped[list["FeeCollection"]] = relationship("FeeCollection", back_populates="student")
    attendance_records: Mapped[list["StudentAttendance"]] = relationship("StudentAttendance", back_populates="student")


class FeeCollection(TenantModel):
    __tablename__ = "school_fee_collections"

    receipt_number: Mapped[str] = mapped_column(String(20), nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_students.id"), nullable=False)
    month: Mapped[str] = mapped_column(String(50), nullable=False)
    amount: Mapped[float] = mapped_column(Float, default=0.0)
    paid_amount: Mapped[float] = mapped_column(Float, default=0.0)
    discount: Mapped[float] = mapped_column(Float, default=0.0)
    balance: Mapped[float] = mapped_column(Float, default=0.0)
    payment_date: Mapped[date | None] = mapped_column(Date)
    payment_method: Mapped[str | None] = mapped_column(String(50))
    status: Mapped[str] = mapped_column(String(20), default="unpaid")

    student: Mapped["Student"] = relationship("Student", back_populates="fee_records")


class StudentAttendance(TenantModel):
    __tablename__ = "school_attendance"

    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("school_students.id"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="present")
    notes: Mapped[str | None] = mapped_column(Text)

    student: Mapped["Student"] = relationship("Student", back_populates="attendance_records")
