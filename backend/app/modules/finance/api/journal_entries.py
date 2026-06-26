from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete as sql_delete
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
import uuid

from app.core.database import get_db
from app.core.security.permissions import Permission
from app.modules.auth.api.deps import require_permissions
from app.modules.auth.models.user import User
from app.modules.finance.services.account_service import AccountService
from app.modules.finance.schemas.account import JournalEntryCreate, JournalLineCreate
from app.modules.finance.models.account import JournalEntry, JournalEntryLine, JournalEntryStatus
from app.shared.utils import PaginationParams

router = APIRouter()


class FrontendLineCreate(BaseModel):
    account_id: uuid.UUID
    description: Optional[str] = None
    debit: float = 0
    credit: float = 0


class FrontendJournalCreate(BaseModel):
    reference: Optional[str] = None
    date: Optional[str] = None
    description: Optional[str] = None
    lines: List[FrontendLineCreate]


@router.get("")
async def list_journal_entries(
    limit: int = Query(50, le=200),
    current_user: User = Depends(require_permissions(Permission.VIEW_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JournalEntry)
        .where(JournalEntry.organization_id == current_user.organization_id)
        .order_by(JournalEntry.created_at.desc())
        .limit(limit)
    )
    entries = result.scalars().all()
    items = []
    for e in entries:
        lines_result = await db.execute(select(JournalEntryLine).where(JournalEntryLine.entry_id == e.id))
        lines = lines_result.scalars().all()
        total_debit = sum(l.debit_amount for l in lines)
        total_credit = sum(l.credit_amount for l in lines)
        items.append({
            "id": str(e.id),
            "reference": e.reference_number or e.number,
            "date": str(e.entry_date),
            "description": e.description,
            "total_debit": total_debit,
            "total_credit": total_credit,
            "status": e.status,
        })
    return {"items": items, "total": len(items)}


@router.post("", status_code=201)
async def create_journal_entry(
    data: FrontendJournalCreate,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    from datetime import date as date_type
    entry_date = date_type.fromisoformat(data.date) if data.date else date_type.today()
    internal_data = JournalEntryCreate(
        entry_date=entry_date,
        description=data.description,
        reference_number=data.reference,
        lines=[
            JournalLineCreate(
                account_id=l.account_id,
                description=l.description,
                debit_amount=l.debit,
                credit_amount=l.credit,
            )
            for l in data.lines if l.account_id
        ]
    )
    service = AccountService(db, current_user.organization_id)
    entry = await service.create_journal_entry(internal_data, current_user.id)
    await service.post_journal_entry(entry.id, current_user.id)
    return {
        "id": str(entry.id),
        "number": entry.number,
        "reference": entry.reference_number or entry.number,
        "status": entry.status,
        "date": str(entry.entry_date),
        "description": entry.description,
    }


@router.delete("/{entry_id}", status_code=204)
async def delete_journal_entry(
    entry_id: uuid.UUID,
    current_user: User = Depends(require_permissions(Permission.MANAGE_FINANCE)),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JournalEntry).where(
            JournalEntry.id == entry_id,
            JournalEntry.organization_id == current_user.organization_id,
        )
    )
    entry = result.scalar_one_or_none()
    if entry:
        await db.execute(sql_delete(JournalEntryLine).where(JournalEntryLine.entry_id == entry_id))
        await db.delete(entry)
        await db.commit()
