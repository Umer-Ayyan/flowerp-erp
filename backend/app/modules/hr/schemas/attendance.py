from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date, time
import uuid
from app.modules.hr.models.attendance import AttendanceStatus, LeaveStatus


class AttendanceCreate(BaseModel):
    employee_id: uuid.UUID
    attendance_date: date
    status: AttendanceStatus
    check_in: Optional[time] = None
    check_out: Optional[time] = None
    overtime_hours: float = 0
    notes: Optional[str] = None
    source: str = "manual"


class AttendanceResponse(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    attendance_date: date
    status: AttendanceStatus
    check_in: Optional[time]
    check_out: Optional[time]
    working_hours: float
    overtime_hours: float
    late_minutes: int
    notes: Optional[str]
    source: str
    created_at: datetime

    class Config:
        from_attributes = True


class LeaveCreate(BaseModel):
    employee_id: uuid.UUID
    leave_type_id: uuid.UUID
    start_date: date
    end_date: date
    reason: Optional[str] = None


class LeaveResponse(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    leave_type_id: uuid.UUID
    start_date: date
    end_date: date
    days: float
    reason: Optional[str]
    status: LeaveStatus
    rejection_reason: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
