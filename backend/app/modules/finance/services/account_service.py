from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.finance.models.account import Account, JournalEntry, JournalEntryLine, JournalEntryStatus
from app.modules.finance.schemas.account import AccountCreate, JournalEntryCreate
from app.shared.exceptions import NotFoundError, BusinessRuleError, DuplicateError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class AccountService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_account(self, data: AccountCreate) -> Account:
        existing = await self.db.execute(
            select(Account).where(
                Account.code == data.code,
                Account.organization_id == self.org_id,
                Account.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Account", "code")

        account = Account(organization_id=self.org_id, **data.model_dump())
        self.db.add(account)
        await self.db.commit()
        await self.db.refresh(account)
        return account

    async def get_account(self, account_id: uuid.UUID) -> Account:
        result = await self.db.execute(
            select(Account).where(
                Account.id == account_id,
                Account.organization_id == self.org_id,
                Account.is_deleted == False,
            )
        )
        account = result.scalar_one_or_none()
        if not account:
            raise NotFoundError("Account", str(account_id))
        return account

    async def list_accounts(self, account_type=None) -> list:
        query = (
            select(Account)
            .where(
                Account.organization_id == self.org_id,
                Account.is_deleted == False,
                Account.is_active,
            )
            .order_by(Account.code)
        )
        if account_type:
            query = query.where(Account.type == account_type)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def create_journal_entry(self, data: JournalEntryCreate, created_by: uuid.UUID) -> JournalEntry:
        total_debit = sum(l.debit_amount for l in data.lines)
        total_credit = sum(l.credit_amount for l in data.lines)
        if abs(total_debit - total_credit) > 0.01:
            raise BusinessRuleError(f"Journal entry must balance. Debit: {total_debit}, Credit: {total_credit}")

        number = await generate_number(self.db, "journal_entry", self.org_id, "journal_entries")

        entry = JournalEntry(
            organization_id=self.org_id,
            number=number,
            entry_date=data.entry_date,
            status=JournalEntryStatus.DRAFT,
            description=data.description,
            notes=data.notes,
            reference_type=data.reference_type,
            reference_id=data.reference_id,
            reference_number=data.reference_number,
            created_by=created_by,
        )
        self.db.add(entry)
        await self.db.flush()

        for line_data in data.lines:
            line = JournalEntryLine(
                organization_id=self.org_id,
                entry_id=entry.id,
                **line_data.model_dump(),
            )
            self.db.add(line)

        await self.db.commit()
        await self.db.refresh(entry, ["lines"])
        return entry

    async def post_journal_entry(self, entry_id: uuid.UUID, posted_by: uuid.UUID) -> JournalEntry:
        result = await self.db.execute(
            select(JournalEntry).where(JournalEntry.id == entry_id, JournalEntry.organization_id == self.org_id)
        )
        entry = result.scalar_one_or_none()
        if not entry:
            raise NotFoundError("JournalEntry", str(entry_id))
        if entry.status != JournalEntryStatus.DRAFT:
            raise BusinessRuleError("Only DRAFT entries can be posted")
        entry.status = JournalEntryStatus.POSTED
        entry.posted_by = posted_by
        await self.db.commit()
        return entry

    async def list_journal_entries(self, params: PaginationParams):
        query = (
            select(JournalEntry)
            .where(
                JournalEntry.organization_id == self.org_id,
                JournalEntry.is_deleted == False,
            )
            .order_by(JournalEntry.entry_date.desc())
        )
        if params.search:
            query = query.where(JournalEntry.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)

    async def get_trial_balance(self) -> list:
        accounts = await self.list_accounts()
        from sqlalchemy import func

        result = []
        for account in accounts:
            lines_result = await self.db.execute(
                select(
                    func.sum(JournalEntryLine.debit_amount),
                    func.sum(JournalEntryLine.credit_amount),
                ).where(
                    JournalEntryLine.account_id == account.id,
                    JournalEntryLine.organization_id == self.org_id,
                )
            )
            row = lines_result.first()
            debit = float(row[0] or 0) + float(account.opening_balance if account.opening_balance > 0 else 0)
            credit = float(row[1] or 0) + float(abs(account.opening_balance) if account.opening_balance < 0 else 0)
            result.append(
                {
                    "account_code": account.code,
                    "account_name": account.name,
                    "account_type": account.type,
                    "debit": debit,
                    "credit": credit,
                    "balance": debit - credit,
                }
            )
        return result
