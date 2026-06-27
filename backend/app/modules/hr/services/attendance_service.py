from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date, timedelta
import uuid

from app.modules.hr.models.attendance import Attendance, Leave, AttendanceStatus, LeaveStatus
from app.modules.hr.schemas.attendance import AttendanceCreate, LeaveCreate
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.pagination import PaginationParams, paginate


class AttendanceService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def mark_attendance(self, data: AttendanceCreate, created_by: uuid.UUID) -> Attendance:
        existing = await self.db.execute(
            select(Attendance).where(
                Attendance.employee_id == data.employee_id,
                Attendance.attendance_date == data.attendance_date,
                Attendance.organization_id == self.org_id,
                Attendance.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise BusinessRuleError(f"Attendance already marked for {data.attendance_date}")

        working_hours = 0
        late_minutes = 0
        if data.check_in and data.check_out:
            from datetime import datetime

            dt_in = datetime.combine(data.attendance_date, data.check_in)
            dt_out = datetime.combine(data.attendance_date, data.check_out)
            diff = (dt_out - dt_in).total_seconds() / 3600
            working_hours = max(0, diff)
            standard_in = data.check_in.replace(hour=9, minute=0, second=0)
            if data.check_in > standard_in:
                late_minutes = int(
                    (
                        datetime.combine(data.attendance_date, data.check_in)
                        - datetime.combine(data.attendance_date, standard_in)
                    ).total_seconds()
                    / 60
                )

        attendance = Attendance(
            organization_id=self.org_id,
            working_hours=working_hours,
            late_minutes=late_minutes,
            **data.model_dump(),
        )
        self.db.add(attendance)
        await self.db.commit()
        await self.db.refresh(attendance)
        return attendance

    async def bulk_mark_attendance(self, records: list, created_by: uuid.UUID) -> list:
        results = []
        for record in records:
            try:
                att = await self.mark_attendance(record, created_by)
                results.append({"success": True, "id": str(att.id)})
            except Exception as e:
                results.append({"success": False, "error": str(e)})
        return results

    async def get_employee_attendance(self, employee_id: uuid.UUID, from_date: date, to_date: date) -> list:
        result = await self.db.execute(
            select(Attendance)
            .where(
                Attendance.employee_id == employee_id,
                Attendance.organization_id == self.org_id,
                Attendance.attendance_date >= from_date,
                Attendance.attendance_date <= to_date,
                Attendance.is_deleted == False,
            )
            .order_by(Attendance.attendance_date)
        )
        return result.scalars().all()

    async def get_monthly_summary(self, employee_id: uuid.UUID, month: int, year: int) -> dict:
        from_date = date(year, month, 1)
        if month == 12:
            to_date = date(year + 1, 1, 1) - timedelta(days=1)
        else:
            to_date = date(year, month + 1, 1) - timedelta(days=1)

        records = await self.get_employee_attendance(employee_id, from_date, to_date)

        summary = {
            "employee_id": str(employee_id),
            "month": month,
            "year": year,
            "present": sum(1 for r in records if r.status == AttendanceStatus.PRESENT),
            "absent": sum(1 for r in records if r.status == AttendanceStatus.ABSENT),
            "late": sum(1 for r in records if r.status == AttendanceStatus.LATE),
            "half_day": sum(1 for r in records if r.status == AttendanceStatus.HALF_DAY),
            "leave": sum(1 for r in records if r.status == AttendanceStatus.LEAVE),
            "total_working_hours": sum(float(r.working_hours) for r in records),
            "total_overtime_hours": sum(float(r.overtime_hours) for r in records),
            "total_late_minutes": sum(r.late_minutes for r in records),
        }
        return summary

    async def apply_leave(self, data: LeaveCreate, created_by: uuid.UUID) -> Leave:
        days = (data.end_date - data.start_date).days + 1

        leave = Leave(
            organization_id=self.org_id,
            days=days,
            status=LeaveStatus.PENDING,
            **data.model_dump(),
        )
        self.db.add(leave)
        await self.db.commit()
        await self.db.refresh(leave)
        return leave

    async def approve_leave(self, leave_id: uuid.UUID, approved_by: uuid.UUID) -> Leave:
        result = await self.db.execute(select(Leave).where(Leave.id == leave_id, Leave.organization_id == self.org_id))
        leave = result.scalar_one_or_none()
        if not leave:
            raise NotFoundError("Leave", str(leave_id))
        if leave.status != LeaveStatus.PENDING:
            raise BusinessRuleError("Only PENDING leave can be approved")
        leave.status = LeaveStatus.APPROVED
        leave.approved_by = approved_by
        await self.db.commit()
        return leave

    async def reject_leave(self, leave_id: uuid.UUID, reason: str, approved_by: uuid.UUID) -> Leave:
        result = await self.db.execute(select(Leave).where(Leave.id == leave_id, Leave.organization_id == self.org_id))
        leave = result.scalar_one_or_none()
        if not leave:
            raise NotFoundError("Leave", str(leave_id))
        leave.status = LeaveStatus.REJECTED
        leave.rejection_reason = reason
        leave.approved_by = approved_by
        await self.db.commit()
        return leave

    async def list_leaves(self, params: PaginationParams, employee_id: uuid.UUID = None, status: LeaveStatus = None):
        query = (
            select(Leave)
            .where(
                Leave.organization_id == self.org_id,
                Leave.is_deleted == False,
            )
            .order_by(Leave.created_at.desc())
        )
        if employee_id:
            query = query.where(Leave.employee_id == employee_id)
        if status:
            query = query.where(Leave.status == status)
        return await paginate(self.db, query, params)
