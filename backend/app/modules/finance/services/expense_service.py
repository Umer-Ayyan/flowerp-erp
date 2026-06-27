from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.finance.models.expense import Expense, ExpenseCategory, ExpenseStatus
from app.modules.finance.schemas.expense import ExpenseCreate, ExpenseCategoryCreate
from app.shared.exceptions import NotFoundError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class ExpenseService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_category(self, data: ExpenseCategoryCreate) -> ExpenseCategory:
        cat = ExpenseCategory(organization_id=self.org_id, **data.model_dump())
        self.db.add(cat)
        await self.db.commit()
        await self.db.refresh(cat)
        return cat

    async def list_categories(self) -> list:
        result = await self.db.execute(
            select(ExpenseCategory).where(
                ExpenseCategory.organization_id == self.org_id,
                ExpenseCategory.is_deleted == False,
            )
        )
        return result.scalars().all()

    async def create(self, data: ExpenseCreate, created_by: uuid.UUID) -> Expense:
        number = await generate_number(self.db, "invoice", self.org_id, "expenses")
        total = data.amount + data.tax_amount

        expense = Expense(
            organization_id=self.org_id,
            number=number,
            total_amount=total,
            status=ExpenseStatus.DRAFT,
            created_by=created_by,
            **data.model_dump(),
        )
        self.db.add(expense)
        await self.db.commit()
        await self.db.refresh(expense)
        return expense

    async def get(self, expense_id: uuid.UUID) -> Expense:
        result = await self.db.execute(
            select(Expense).where(
                Expense.id == expense_id,
                Expense.organization_id == self.org_id,
                Expense.is_deleted == False,
            )
        )
        expense = result.scalar_one_or_none()
        if not expense:
            raise NotFoundError("Expense", str(expense_id))
        return expense

    async def list(self, params: PaginationParams, category_id: uuid.UUID = None):
        query = (
            select(Expense)
            .where(
                Expense.organization_id == self.org_id,
                Expense.is_deleted == False,
            )
            .order_by(Expense.expense_date.desc())
        )
        if category_id:
            query = query.where(Expense.category_id == category_id)
        return await paginate(self.db, query, params)

    async def approve(self, expense_id: uuid.UUID, approved_by: uuid.UUID) -> Expense:
        expense = await self.get(expense_id)
        expense.status = ExpenseStatus.APPROVED
        expense.approved_by = approved_by
        await self.db.commit()
        return expense
