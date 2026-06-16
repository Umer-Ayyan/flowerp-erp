from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.hr.services.payroll_service import PayrollService
from app.modules.hr.schemas.payroll import PayrollRunCreate, PayrollRunResponse, PayslipResponse

router = APIRouter()


@router.get("", response_model=list[PayrollRunResponse])
async def list_payroll_runs(
    current_user: User = Depends(require_permissions(Permission.MANAGE_PAYROLL)),
    db: AsyncSession = Depends(get_db),
):
    service = PayrollService(db, current_user.organization_id)
    runs = await service.list_runs()
    return [PayrollRunResponse.model_validate(r) for r in runs]


@router.post("", response_model=PayrollRunResponse, status_code=201)
async def create_payroll_run(
    data: PayrollRunCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PAYROLL)),
    db: AsyncSession = Depends(get_db),
):
    service = PayrollService(db, current_user.organization_id)
    run = await service.create_run(data, current_user.id)
    return PayrollRunResponse.model_validate(run)


@router.get("/{run_id}", response_model=PayrollRunResponse)
async def get_payroll_run(
    run_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PAYROLL)),
    db: AsyncSession = Depends(get_db),
):
    service = PayrollService(db, current_user.organization_id)
    run = await service.get_run(run_id)
    return PayrollRunResponse.model_validate(run)


@router.post("/{run_id}/process", response_model=PayrollRunResponse)
async def process_payroll(
    run_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PAYROLL)),
    db: AsyncSession = Depends(get_db),
):
    service = PayrollService(db, current_user.organization_id)
    run = await service.process_payroll(run_id)
    return PayrollRunResponse.model_validate(run)


@router.get("/{run_id}/payslips", response_model=list[PayslipResponse])
async def get_payslips(
    run_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_PAYROLL)),
    db: AsyncSession = Depends(get_db),
):
    service = PayrollService(db, current_user.organization_id)
    payslips = await service.get_payslips(run_id)
    return [PayslipResponse.model_validate(p) for p in payslips]
