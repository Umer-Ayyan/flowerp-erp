from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
import uuid
from app.modules.finance.models.account import AccountType, AccountSubType, JournalEntryStatus


class AccountCreate(BaseModel):
    code: str
    name: str
    type: AccountType
    sub_type: Optional[AccountSubType] = None
    parent_id: Optional[uuid.UUID] = None
    description: Optional[str] = None
    opening_balance: float = 0
    currency: str = "PKR"


class AccountResponse(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    type: AccountType
    sub_type: Optional[AccountSubType]
    parent_id: Optional[uuid.UUID]
    description: Optional[str]
    is_active: bool
    is_system: bool
    opening_balance: float
    currency: str
    created_at: datetime

    class Config:
        from_attributes = True


class JournalLineCreate(BaseModel):
    account_id: uuid.UUID
    description: Optional[str] = None
    debit_amount: float = 0
    credit_amount: float = 0
    partner_id: Optional[uuid.UUID] = None
    partner_type: Optional[str] = None


class JournalEntryCreate(BaseModel):
    entry_date: date
    description: Optional[str] = None
    notes: Optional[str] = None
    reference_type: Optional[str] = None
    reference_id: Optional[uuid.UUID] = None
    reference_number: Optional[str] = None
    lines: List[JournalLineCreate]


class JournalLineResponse(BaseModel):
    id: uuid.UUID
    account_id: uuid.UUID
    account_name: Optional[str] = None
    description: Optional[str]
    debit_amount: float
    credit_amount: float

    class Config:
        from_attributes = True


class JournalEntryResponse(BaseModel):
    id: uuid.UUID
    number: str
    entry_date: date
    status: JournalEntryStatus
    description: Optional[str]
    reference_number: Optional[str]
    lines: List[JournalLineResponse]
    created_at: datetime

    class Config:
        from_attributes = True
