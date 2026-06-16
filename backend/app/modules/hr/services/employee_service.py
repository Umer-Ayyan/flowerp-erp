from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.hr.models.employee import Employee, Department, Designation, EmployeeStatus
from app.modules.hr.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.shared.exceptions import NotFoundError, DuplicateError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class EmployeeService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: EmployeeCreate) -> Employee:
        number = await generate_number(self.db, "employee", self.org_id, "employees")

        employee = Employee(
            organization_id=self.org_id,
            employee_number=number,
            status=EmployeeStatus.PROBATION,
            annual_leave_balance=0,
            sick_leave_balance=0,
            **data.model_dump(),
        )
        self.db.add(employee)
        await self.db.commit()
        await self.db.refresh(employee)
        return employee

    async def get(self, employee_id: uuid.UUID) -> Employee:
        result = await self.db.execute(
            select(Employee).where(
                Employee.id == employee_id,
                Employee.organization_id == self.org_id,
                Employee.is_deleted == False,
            )
        )
        employee = result.scalar_one_or_none()
        if not employee:
            raise NotFoundError("Employee", str(employee_id))
        return employee

    async def list(self, params: PaginationParams, status: EmployeeStatus = None):
        query = select(Employee).where(
            Employee.organization_id == self.org_id,
            Employee.is_deleted == False,
        )
        if status:
            query = query.where(Employee.status == status)
        if params.search:
            query = query.where(
                (Employee.first_name.ilike(f"%{params.search}%")) |
                (Employee.last_name.ilike(f"%{params.search}%")) |
                (Employee.employee_number.ilike(f"%{params.search}%")) |
                (Employee.cnic.ilike(f"%{params.search}%"))
            )
        return await paginate(self.db, query, params)

    async def update(self, employee_id: uuid.UUID, data: EmployeeUpdate) -> Employee:
        employee = await self.get(employee_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(employee, field, value)
        await self.db.commit()
        await self.db.refresh(employee)
        return employee

    async def create_department(self, name: str, code: str, description: str = None) -> Department:
        dept = Department(
            organization_id=self.org_id,
            name=name,
            code=code,
            description=description,
        )
        self.db.add(dept)
        await self.db.commit()
        await self.db.refresh(dept)
        return dept

    async def list_departments(self) -> list:
        result = await self.db.execute(
            select(Department).where(
                Department.organization_id == self.org_id,
                Department.is_deleted == False,
            )
        )
        return result.scalars().all()

    async def create_designation(self, name: str, department_id: uuid.UUID = None) -> Designation:
        desig = Designation(
            organization_id=self.org_id,
            name=name,
            department_id=department_id,
        )
        self.db.add(desig)
        await self.db.commit()
        await self.db.refresh(desig)
        return desig

    async def list_designations(self) -> list:
        result = await self.db.execute(
            select(Designation).where(
                Designation.organization_id == self.org_id,
                Designation.is_deleted == False,
            )
        )
        return result.scalars().all()
