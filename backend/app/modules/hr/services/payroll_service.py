from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date
import uuid
import calendar

from app.modules.hr.models.employee import Employee, EmployeeStatus
from app.modules.hr.models.payroll import PayrollRun, Payslip, SalaryComponent, PayrollStatus
from app.modules.hr.models.attendance import Attendance, AttendanceStatus
from app.modules.hr.schemas.payroll import PayrollRunCreate
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.numbering import generate_number


class PayrollService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_run(self, data: PayrollRunCreate, created_by: uuid.UUID) -> PayrollRun:
        existing = await self.db.execute(
            select(PayrollRun).where(
                PayrollRun.month == data.month,
                PayrollRun.year == data.year,
                PayrollRun.organization_id == self.org_id,
                PayrollRun.status != PayrollStatus.CANCELLED,
            )
        )
        if existing.scalar_one_or_none():
            raise BusinessRuleError(f"Payroll for {data.month}/{data.year} already exists")

        run = PayrollRun(
            organization_id=self.org_id,
            status=PayrollStatus.DRAFT,
            created_by=created_by,
            **data.model_dump(),
        )
        self.db.add(run)
        await self.db.commit()
        await self.db.refresh(run)
        return run

    async def process_payroll(self, run_id: uuid.UUID) -> PayrollRun:
        run_result = await self.db.execute(
            select(PayrollRun).where(PayrollRun.id == run_id, PayrollRun.organization_id == self.org_id)
        )
        run = run_result.scalar_one_or_none()
        if not run:
            raise NotFoundError("PayrollRun", str(run_id))
        if run.status != PayrollStatus.DRAFT:
            raise BusinessRuleError("Only DRAFT payroll runs can be processed")

        run.status = PayrollStatus.PROCESSING
        await self.db.flush()

        employees_result = await self.db.execute(
            select(Employee).where(
                Employee.organization_id == self.org_id,
                Employee.status.in_([EmployeeStatus.ACTIVE, EmployeeStatus.PROBATION]),
                Employee.is_deleted == False,
            )
        )
        employees = employees_result.scalars().all()
        working_days = self._get_working_days(run.year, run.month)

        total_gross = 0
        total_deductions = 0
        total_net = 0

        for employee in employees:
            payslip = await self._generate_payslip(run, employee, working_days)
            self.db.add(payslip)
            total_gross += float(payslip.gross_salary)
            total_deductions += float(payslip.total_deductions)
            total_net += float(payslip.net_salary)

        run.total_employees = len(employees)
        run.total_gross = total_gross
        run.total_deductions = total_deductions
        run.total_net = total_net
        run.status = PayrollStatus.APPROVED

        await self.db.commit()
        await self.db.refresh(run)
        return run

    async def _generate_payslip(self, run: PayrollRun, employee: Employee, working_days: int) -> Payslip:
        attendance_result = await self.db.execute(
            select(Attendance).where(
                Attendance.employee_id == employee.id,
                Attendance.organization_id == self.org_id,
                Attendance.attendance_date >= run.from_date,
                Attendance.attendance_date <= run.to_date,
                Attendance.is_deleted == False,
            )
        )
        attendances = attendance_result.scalars().all()

        present_days = sum(1 for a in attendances if a.status in [
            AttendanceStatus.PRESENT, AttendanceStatus.LATE
        ])
        half_days = sum(1 for a in attendances if a.status == AttendanceStatus.HALF_DAY)
        leave_days = sum(1 for a in attendances if a.status == AttendanceStatus.LEAVE)
        overtime_hours = sum(float(a.overtime_hours) for a in attendances)

        effective_days = present_days + (half_days * 0.5) + leave_days
        absent_days = working_days - effective_days

        daily_rate = float(employee.basic_salary) / working_days if working_days > 0 else 0
        earned_basic = daily_rate * effective_days

        overtime_rate = (float(employee.basic_salary) / (working_days * 8)) * 1.5
        overtime_pay = overtime_rate * overtime_hours

        gross = earned_basic + overtime_pay
        income_tax = self._calculate_income_tax(gross * 12) / 12
        total_deductions = income_tax
        net = gross - total_deductions

        number = await generate_number(self.db, "payslip", self.org_id, "payslips")

        return Payslip(
            organization_id=self.org_id,
            number=number,
            payroll_run_id=run.id,
            employee_id=employee.id,
            working_days=working_days,
            present_days=present_days + (half_days * 0.5),
            absent_days=absent_days,
            leave_days=leave_days,
            overtime_hours=overtime_hours,
            basic_salary=float(employee.basic_salary),
            gross_salary=gross,
            total_deductions=total_deductions,
            net_salary=net,
            income_tax=income_tax,
            status=PayrollStatus.APPROVED,
            components=[
                {"name": "Basic Salary", "type": "earning", "amount": earned_basic},
                {"name": "Overtime", "type": "earning", "amount": overtime_pay},
                {"name": "Income Tax", "type": "deduction", "amount": income_tax},
            ],
        )

    def _get_working_days(self, year: int, month: int) -> int:
        _, days_in_month = calendar.monthrange(year, month)
        working = 0
        for day in range(1, days_in_month + 1):
            d = date(year, month, day)
            if d.weekday() < 5:  # Mon-Fri
                working += 1
        return working

    def _calculate_income_tax(self, annual_income: float) -> float:
        """Pakistan FBR income tax slabs 2024-25."""
        if annual_income <= 600000:
            return 0
        elif annual_income <= 1200000:
            return (annual_income - 600000) * 0.025
        elif annual_income <= 2200000:
            return 15000 + (annual_income - 1200000) * 0.125
        elif annual_income <= 3200000:
            return 140000 + (annual_income - 2200000) * 0.20
        elif annual_income <= 4100000:
            return 340000 + (annual_income - 3200000) * 0.25
        else:
            return 565000 + (annual_income - 4100000) * 0.35

    async def get_run(self, run_id: uuid.UUID) -> PayrollRun:
        result = await self.db.execute(
            select(PayrollRun).where(PayrollRun.id == run_id, PayrollRun.organization_id == self.org_id)
        )
        run = result.scalar_one_or_none()
        if not run:
            raise NotFoundError("PayrollRun", str(run_id))
        return run

    async def list_runs(self) -> list:
        result = await self.db.execute(
            select(PayrollRun).where(
                PayrollRun.organization_id == self.org_id,
                PayrollRun.is_deleted == False,
            ).order_by(PayrollRun.year.desc(), PayrollRun.month.desc())
        )
        return result.scalars().all()

    async def get_payslips(self, run_id: uuid.UUID) -> list:
        result = await self.db.execute(
            select(Payslip).where(
                Payslip.payroll_run_id == run_id,
                Payslip.organization_id == self.org_id,
            )
        )
        return result.scalars().all()
