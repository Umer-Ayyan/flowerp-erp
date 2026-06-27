from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List
from datetime import date
import uuid
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.hr.services.attendance_service import AttendanceService
from app.modules.hr.schemas.attendance import AttendanceCreate, AttendanceResponse, LeaveCreate, LeaveResponse
from app.modules.hr.models.attendance import LeaveStatus
from app.shared.utils import PaginationParams

router = APIRouter()


class LeaveActionRequest(BaseModel):
    reason: Optional[str] = None


@router.get("")
async def list_attendance(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    date: Optional[str] = None,
    employee_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select, func
    from app.modules.hr.models.attendance import Attendance

    org_id = current_user.organization_id
    q = select(Attendance).where(Attendance.organization_id == org_id)
    if date:
        from datetime import date as date_type

        try:
            d = date_type.fromisoformat(date)
            q = q.where(Attendance.attendance_date == d)
        except ValueError:
            pass  # intentional: invalid date string — ignore filter, return all records
    if employee_id:
        q = q.where(Attendance.employee_id == employee_id)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar()
    items = (
        (
            await db.execute(
                q.order_by(Attendance.attendance_date.desc()).offset((page - 1) * page_size).limit(page_size)
            )
        )
        .scalars()
        .all()
    )
    return {
        "total": total,
        "page": page,
        "items": [
            {
                "id": str(a.id),
                "employee_id": str(a.employee_id),
                "date": str(a.attendance_date),
                "check_in": str(a.check_in) if a.check_in else None,
                "check_out": str(a.check_out) if a.check_out else None,
                "status": a.status,
                "notes": a.notes,
            }
            for a in items
        ],
    }


@router.post("", response_model=AttendanceResponse, status_code=201)
async def mark_attendance(
    data: AttendanceCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    attendance = await service.mark_attendance(data, current_user.id)
    return AttendanceResponse.model_validate(attendance)


@router.post("/bulk", status_code=201)
async def bulk_mark_attendance(
    records: List[AttendanceCreate],
    current_user: User = Depends(require_permissions(Permission.MANAGE_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    return await service.bulk_mark_attendance(records, current_user.id)


@router.get("/employee/{employee_id}")
async def get_employee_attendance(
    employee_id: uuid.UUID,
    from_date: date = Query(...),
    to_date: date = Query(...),
    current_user: User = Depends(require_permissions(Permission.VIEW_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    records = await service.get_employee_attendance(employee_id, from_date, to_date)
    return [AttendanceResponse.model_validate(r) for r in records]


@router.get("/summary/{employee_id}")
async def get_monthly_summary(
    employee_id: uuid.UUID,
    month: int = Query(..., ge=1, le=12),
    year: int = Query(..., ge=2020),
    current_user: User = Depends(require_permissions(Permission.VIEW_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    return await service.get_monthly_summary(employee_id, month, year)


@router.get("/leaves", response_model=list)
async def list_leaves(
    params: PaginationParams = Depends(),
    employee_id: Optional[uuid.UUID] = None,
    status: Optional[LeaveStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    return await service.list_leaves(params, employee_id, status)


@router.post("/leaves", response_model=LeaveResponse, status_code=201)
async def apply_leave(
    data: LeaveCreate,
    current_user: User = Depends(require_permissions(Permission.VIEW_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    leave = await service.apply_leave(data, current_user.id)
    return LeaveResponse.model_validate(leave)


@router.post("/leaves/{leave_id}/approve")
async def approve_leave(
    leave_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    leave = await service.approve_leave(leave_id, current_user.id)
    return {"status": leave.status}


@router.post("/leaves/{leave_id}/reject")
async def reject_leave(
    leave_id: uuid.UUID,
    data: LeaveActionRequest,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ATTENDANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AttendanceService(db, current_user.organization_id)
    leave = await service.reject_leave(leave_id, data.reason or "", current_user.id)
    return {"status": leave.status}
