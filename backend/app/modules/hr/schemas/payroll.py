from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.hr.models.payroll import PayrollStatus


class PayrollRunCreate(BaseModel):
    month: int
    year: int
    from_date: date
    to_date: date
    notes: Optional[str] = None


class PayrollRunResponse(BaseModel):
    id: uuid.UUID
    month: int
    year: int
    status: PayrollStatus
    from_date: date
    to_date: date
    total_employees: int
    total_gross: float
    total_deductions: float
    total_net: float
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class PayslipResponse(BaseModel):
    id: uuid.UUID
    number: str
    payroll_run_id: uuid.UUID
    employee_id: uuid.UUID
    working_days: float
    present_days: float
    absent_days: float
    leave_days: float
    overtime_hours: float
    basic_salary: float
    gross_salary: float
    total_deductions: float
    net_salary: float
    income_tax: float
    components: List[dict]
    status: PayrollStatus
    payment_date: Optional[date]
    created_at: datetime

    class Config:
        from_attributes = True
