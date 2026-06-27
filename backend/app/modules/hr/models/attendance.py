from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, Time, Boolean
from sqlalchemy.dialects.postgresql import UUID
from datetime import date, time
import uuid
import enum

from app.core.database import TenantModel


class AttendanceStatus(str, enum.Enum):
    PRESENT = "present"
    ABSENT = "absent"
    LATE = "late"
    HALF_DAY = "half_day"
    HOLIDAY = "holiday"
    LEAVE = "leave"
    WORK_FROM_HOME = "work_from_home"


class LeaveStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class LeaveType(TenantModel):
    __tablename__ = "leave_types"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    annual_days: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    is_paid: Mapped[bool] = mapped_column(Boolean, default=True)
    requires_approval: Mapped[bool] = mapped_column(Boolean, default=True)
    description: Mapped[str | None] = mapped_column(Text)

    leaves: Mapped[list["Leave"]] = relationship("Leave", back_populates="leave_type")


class Attendance(TenantModel):
    __tablename__ = "attendances"

    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False, index=True
    )
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[AttendanceStatus] = mapped_column(SAEnum(AttendanceStatus, native_enum=False), nullable=False)
    check_in: Mapped[time | None] = mapped_column(Time)
    check_out: Mapped[time | None] = mapped_column(Time)
    working_hours: Mapped[float] = mapped_column(Numeric(4, 2), default=0)
    overtime_hours: Mapped[float] = mapped_column(Numeric(4, 2), default=0)
    late_minutes: Mapped[int] = mapped_column(default=0)
    notes: Mapped[str | None] = mapped_column(Text)
    source: Mapped[str] = mapped_column(String(20), default="manual")  # manual, biometric, mobile

    employee: Mapped["Employee"] = relationship("Employee", back_populates="attendances")


class Leave(TenantModel):
    __tablename__ = "leaves"

    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False, index=True
    )
    leave_type_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("leave_types.id"), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    days: Mapped[float] = mapped_column(Numeric(4, 1), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)
    status: Mapped[LeaveStatus] = mapped_column(SAEnum(LeaveStatus, native_enum=False), default=LeaveStatus.PENDING)
    approved_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    rejection_reason: Mapped[str | None] = mapped_column(Text)

    employee: Mapped["Employee"] = relationship("Employee", back_populates="leaves")
    leave_type: Mapped["LeaveType"] = relationship("LeaveType", back_populates="leaves")
