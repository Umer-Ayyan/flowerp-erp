from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.finance.services.expense_service import ExpenseService
from app.modules.finance.schemas.expense import ExpenseCreate, ExpenseResponse, ExpenseCategoryCreate
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("/categories")
async def list_expense_categories(
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    return await service.list_categories()


@router.post("/categories", status_code=201)
async def create_expense_category(
    data: ExpenseCategoryCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    return await service.create_category(data)


@router.get("", response_model=list)
async def list_expenses(
    params: PaginationParams = Depends(),
    category_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    return await service.list(params, category_id)


@router.post("", response_model=ExpenseResponse, status_code=201)
async def create_expense(
    data: ExpenseCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    expense = await service.create(data, current_user.id)
    return ExpenseResponse.model_validate(expense)


@router.get("/{expense_id}", response_model=ExpenseResponse)
async def get_expense(
    expense_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    expense = await service.get(expense_id)
    return ExpenseResponse.model_validate(expense)


@router.post("/{expense_id}/approve")
async def approve_expense(
    expense_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db, current_user.organization_id)
    expense = await service.approve(expense_id, current_user.id)
    return {"status": expense.status}
