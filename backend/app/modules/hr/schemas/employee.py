from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, date
import uuid
from app.modules.hr.models.employee import EmployeeStatus, EmploymentType


class EmployeeCreate(BaseModel):
    first_name: str
    last_name: str
    father_name: Optional[str] = None
    cnic: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    marital_status: Optional[str] = None
    blood_group: Optional[str] = None
    department_id: Optional[uuid.UUID] = None
    designation_id: Optional[uuid.UUID] = None
    reports_to_id: Optional[uuid.UUID] = None
    employment_type: EmploymentType = EmploymentType.FULL_TIME
    joining_date: date
    basic_salary: float = 0
    bank_account: Optional[str] = None
    bank_name: Optional[str] = None
    bank_iban: Optional[str] = None


class EmployeeUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    department_id: Optional[uuid.UUID] = None
    designation_id: Optional[uuid.UUID] = None
    status: Optional[EmployeeStatus] = None
    basic_salary: Optional[float] = None
    bank_account: Optional[str] = None
    bank_name: Optional[str] = None
    bank_iban: Optional[str] = None
    confirmation_date: Optional[date] = None
    termination_date: Optional[date] = None


class EmployeeListResponse(BaseModel):
    id: uuid.UUID
    employee_number: str
    first_name: str
    last_name: str
    phone: Optional[str]
    status: EmployeeStatus
    employment_type: EmploymentType
    joining_date: date
    basic_salary: float
    created_at: datetime

    class Config:
        from_attributes = True

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}"


class EmployeeResponse(EmployeeListResponse):
    father_name: Optional[str]
    cnic: Optional[str]
    email: Optional[str]
    address: Optional[str]
    city: Optional[str]
    date_of_birth: Optional[date]
    gender: Optional[str]
    blood_group: Optional[str]
    department_id: Optional[uuid.UUID]
    designation_id: Optional[uuid.UUID]
    reports_to_id: Optional[uuid.UUID]
    confirmation_date: Optional[date]
    termination_date: Optional[date]
    bank_account: Optional[str]
    bank_name: Optional[str]
    annual_leave_balance: float
    sick_leave_balance: float
    updated_at: datetime

    class Config:
        from_attributes = True
