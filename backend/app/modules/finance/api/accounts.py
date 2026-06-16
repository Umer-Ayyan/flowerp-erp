from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.finance.services.account_service import AccountService
from app.modules.finance.schemas.account import AccountCreate, AccountResponse, JournalEntryCreate, JournalEntryResponse
from app.modules.finance.models.account import AccountType
from app.shared.utils import PaginationParams

router = APIRouter()


@router.get("", response_model=list[AccountResponse])
async def list_accounts(
    type: Optional[AccountType] = None,
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    return await service.list_accounts(type)


@router.post("", response_model=AccountResponse, status_code=201)
async def create_account(
    data: AccountCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_ACCOUNTS)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    account = await service.create_account(data)
    return AccountResponse.model_validate(account)


@router.get("/trial-balance")
async def get_trial_balance(
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    return await service.get_trial_balance()


@router.get("/journal", response_model=list)
async def list_journal_entries(
    params: PaginationParams = Depends(),
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    return await service.list_journal_entries(params)


@router.post("/journal", response_model=JournalEntryResponse, status_code=201)
async def create_journal_entry(
    data: JournalEntryCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    entry = await service.create_journal_entry(data, current_user.id)
    return JournalEntryResponse.model_validate(entry)


@router.post("/journal/{entry_id}/post")
async def post_journal_entry(
    entry_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    service = AccountService(db, current_user.organization_id)
    entry = await service.post_journal_entry(entry_id, current_user.id)
    return {"status": entry.status, "number": entry.number}
