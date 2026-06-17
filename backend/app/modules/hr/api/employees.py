from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.hr.services.employee_service import EmployeeService
from app.modules.hr.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse, EmployeeListResponse
from app.modules.hr.models.employee import EmployeeStatus
from app.shared.utils import PaginationParams
from pydantic import BaseModel

router = APIRouter()


class DepartmentCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None


class DesignationCreate(BaseModel):
    name: str
    department_id: Optional[uuid.UUID] = None


@router.get("/departments")
async def list_departments(
    current_user: User = Depends(require_permissions(Permission.VIEW_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    return await service.list_departments()


@router.post("/departments", status_code=201)
async def create_department(
    data: DepartmentCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    return await service.create_department(data.name, data.code, data.description)


@router.get("/designations")
async def list_designations(
    current_user: User = Depends(require_permissions(Permission.VIEW_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    return await service.list_designations()


@router.post("/designations", status_code=201)
async def create_designation(
    data: DesignationCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    return await service.create_designation(data.name, data.department_id)


@router.get("")
async def list_employees(
    params: PaginationParams = Depends(),
    status: Optional[EmployeeStatus] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    result = await service.list(params, status)
    return {
        "items": [EmployeeListResponse.model_validate(e).model_dump() for e in result.items],
        "total": result.total,
        "page": result.page,
        "pages": result.total_pages,
    }


@router.post("", response_model=EmployeeResponse, status_code=201)
async def create_employee(
    data: EmployeeCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    employee = await service.create(data)
    return EmployeeResponse.model_validate(employee)


@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    employee = await service.get(employee_id)
    return EmployeeResponse.model_validate(employee)


@router.patch("/{employee_id}", response_model=EmployeeResponse)
async def update_employee(
    employee_id: uuid.UUID,
    data: EmployeeUpdate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_HR)),
    db: AsyncSession = Depends(get_db),
):
    service = EmployeeService(db, current_user.organization_id)
    employee = await service.update(employee_id, data)
    return EmployeeResponse.model_validate(employee)
