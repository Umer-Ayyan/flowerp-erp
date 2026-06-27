from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, JSON, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class EmployeeStatus(str, enum.Enum):
    ACTIVE = "active"
    ON_LEAVE = "on_leave"
    TERMINATED = "terminated"
    RESIGNED = "resigned"
    PROBATION = "probation"


class EmploymentType(str, enum.Enum):
    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    CONTRACT = "contract"
    DAILY_WAGE = "daily_wage"


class Department(TenantModel):
    __tablename__ = "departments"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id"))
    manager_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    description: Mapped[str | None] = mapped_column(Text)

    parent: Mapped["Department | None"] = relationship("Department", remote_side="Department.id")
    employees: Mapped[list["Employee"]] = relationship("Employee", back_populates="department")


class Designation(TenantModel):
    __tablename__ = "designations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id"))
    description: Mapped[str | None] = mapped_column(Text)

    employees: Mapped[list["Employee"]] = relationship("Employee", back_populates="designation")


class Employee(TenantModel):
    __tablename__ = "employees"
    __table_args__ = (UniqueConstraint("organization_id", "employee_number", name="uq_employees_org_number"),)

    employee_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    father_name: Mapped[str | None] = mapped_column(String(200))
    cnic: Mapped[str | None] = mapped_column(String(20), index=True)  # Pakistan CNIC
    phone: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(255))
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(String(10))
    marital_status: Mapped[str | None] = mapped_column(String(20))
    blood_group: Mapped[str | None] = mapped_column(String(5))
    photo_url: Mapped[str | None] = mapped_column(String(500))

    department_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("departments.id"))
    designation_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("designations.id"))
    reports_to_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("employees.id"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))  # Link to auth user

    employment_type: Mapped[EmploymentType] = mapped_column(
        SAEnum(EmploymentType, native_enum=False), default=EmploymentType.FULL_TIME
    )
    status: Mapped[EmployeeStatus] = mapped_column(
        SAEnum(EmployeeStatus, native_enum=False), default=EmployeeStatus.PROBATION
    )
    joining_date: Mapped[date] = mapped_column(Date, nullable=False)
    confirmation_date: Mapped[date | None] = mapped_column(Date)
    termination_date: Mapped[date | None] = mapped_column(Date)

    # Salary
    basic_salary: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    bank_account: Mapped[str | None] = mapped_column(String(100))
    bank_name: Mapped[str | None] = mapped_column(String(200))
    bank_iban: Mapped[str | None] = mapped_column(String(50))

    # Leave balance
    annual_leave_balance: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    sick_leave_balance: Mapped[float] = mapped_column(Numeric(5, 1), default=0)

    extra_data: Mapped[dict] = mapped_column(JSON, default=dict)

    department: Mapped["Department"] = relationship("Department", back_populates="employees")
    designation: Mapped["Designation"] = relationship("Designation", back_populates="employees")
    attendances: Mapped[list["Attendance"]] = relationship("Attendance", back_populates="employee")
    leaves: Mapped[list["Leave"]] = relationship("Leave", back_populates="employee")

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    def __repr__(self):
        return f"<Employee {self.employee_number}: {self.full_name}>"
