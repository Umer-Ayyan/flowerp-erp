from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date
import uuid
from app.modules.finance.models.expense import ExpenseStatus


class ExpenseCategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    account_id: Optional[uuid.UUID] = None
    parent_id: Optional[uuid.UUID] = None


class ExpenseCreate(BaseModel):
    category_id: uuid.UUID
    expense_date: date
    amount: float
    tax_amount: float = 0
    description: str
    vendor_id: Optional[uuid.UUID] = None
    payment_method: Optional[str] = None
    notes: Optional[str] = None


class ExpenseResponse(BaseModel):
    id: uuid.UUID
    number: str
    category_id: uuid.UUID
    expense_date: date
    amount: float
    tax_amount: float
    total_amount: float
    status: ExpenseStatus
    description: str
    vendor_id: Optional[uuid.UUID]
    payment_method: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
