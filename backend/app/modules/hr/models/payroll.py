from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, Boolean, JSON
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class ComponentType(str, enum.Enum):
    EARNING = "earning"
    DEDUCTION = "deduction"


class PayrollStatus(str, enum.Enum):
    DRAFT = "draft"
    PROCESSING = "processing"
    APPROVED = "approved"
    PAID = "paid"
    CANCELLED = "cancelled"


class SalaryComponent(TenantModel):
    __tablename__ = "salary_components"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    type: Mapped[ComponentType] = mapped_column(SAEnum(ComponentType, native_enum=False), nullable=False)
    is_taxable: Mapped[bool] = mapped_column(Boolean, default=True)
    is_percentage: Mapped[bool] = mapped_column(Boolean, default=False)
    percentage_of: Mapped[str | None] = mapped_column(String(50))  # "basic" or component code
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    description: Mapped[str | None] = mapped_column(Text)


class PayrollRun(TenantModel):
    __tablename__ = "payroll_runs"

    month: Mapped[int] = mapped_column(nullable=False)
    year: Mapped[int] = mapped_column(nullable=False)
    status: Mapped[PayrollStatus] = mapped_column(SAEnum(PayrollStatus, native_enum=False), default=PayrollStatus.DRAFT)
    from_date: Mapped[date] = mapped_column(Date, nullable=False)
    to_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_employees: Mapped[int] = mapped_column(default=0)
    total_gross: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    total_deductions: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    total_net: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    notes: Mapped[str | None] = mapped_column(Text)
    approved_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    payslips: Mapped[list["Payslip"]] = relationship("Payslip", back_populates="payroll_run")


class Payslip(TenantModel):
    __tablename__ = "payslips"

    number: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    payroll_run_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("payroll_runs.id"), nullable=False)
    employee_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False)

    working_days: Mapped[float] = mapped_column(Numeric(4, 1), default=0)
    present_days: Mapped[float] = mapped_column(Numeric(4, 1), default=0)
    absent_days: Mapped[float] = mapped_column(Numeric(4, 1), default=0)
    leave_days: Mapped[float] = mapped_column(Numeric(4, 1), default=0)
    overtime_hours: Mapped[float] = mapped_column(Numeric(5, 2), default=0)

    basic_salary: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    gross_salary: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    total_deductions: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    net_salary: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    income_tax: Mapped[float] = mapped_column(Numeric(14, 2), default=0)

    components: Mapped[list] = mapped_column(JSON, default=list)  # [{name, type, amount}]
    status: Mapped[PayrollStatus] = mapped_column(SAEnum(PayrollStatus, native_enum=False), default=PayrollStatus.DRAFT)
    payment_date: Mapped[date | None] = mapped_column(Date)
    payment_method: Mapped[str | None] = mapped_column(String(50))
    bank_transfer_ref: Mapped[str | None] = mapped_column(String(100))

    payroll_run: Mapped["PayrollRun"] = relationship("PayrollRun", back_populates="payslips")
    employee: Mapped["Employee"] = relationship("Employee")
