from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, Text, Numeric, Enum as SAEnum, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class AccountType(str, enum.Enum):
    ASSET = "asset"
    LIABILITY = "liability"
    EQUITY = "equity"
    REVENUE = "revenue"
    EXPENSE = "expense"


class AccountSubType(str, enum.Enum):
    # Assets
    CASH = "cash"
    BANK = "bank"
    ACCOUNTS_RECEIVABLE = "accounts_receivable"
    INVENTORY = "inventory"
    FIXED_ASSET = "fixed_asset"
    # Liabilities
    ACCOUNTS_PAYABLE = "accounts_payable"
    SHORT_TERM_LOAN = "short_term_loan"
    LONG_TERM_LOAN = "long_term_loan"
    TAX_PAYABLE = "tax_payable"
    # Equity
    RETAINED_EARNINGS = "retained_earnings"
    SHARE_CAPITAL = "share_capital"
    # Revenue
    SALES_REVENUE = "sales_revenue"
    OTHER_INCOME = "other_income"
    # Expense
    COST_OF_GOODS_SOLD = "cost_of_goods_sold"
    OPERATING_EXPENSE = "operating_expense"
    PAYROLL_EXPENSE = "payroll_expense"


class Account(TenantModel):
    __tablename__ = "accounts"

    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[AccountType] = mapped_column(SAEnum(AccountType, native_enum=False), nullable=False)
    sub_type: Mapped[AccountSubType | None] = mapped_column(SAEnum(AccountSubType, native_enum=False))
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("accounts.id"))
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)  # Cannot be deleted
    opening_balance: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    currency: Mapped[str] = mapped_column(String(10), default="PKR")

    parent: Mapped["Account | None"] = relationship("Account", remote_side="Account.id")
    children: Mapped[list["Account"]] = relationship("Account", overlaps="parent")
    journal_lines: Mapped[list["JournalEntryLine"]] = relationship("JournalEntryLine", back_populates="account")

    def __repr__(self):
        return f"<Account {self.code}: {self.name}>"


class JournalEntryStatus(str, enum.Enum):
    DRAFT = "draft"
    POSTED = "posted"
    REVERSED = "reversed"


class JournalEntry(TenantModel):
    __tablename__ = "journal_entries"

    number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    entry_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[JournalEntryStatus] = mapped_column(
        SAEnum(JournalEntryStatus, native_enum=False), default=JournalEntryStatus.DRAFT
    )
    reference_type: Mapped[str | None] = mapped_column(String(50))
    reference_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    reference_number: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    posted_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    reversed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    reversal_of_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("journal_entries.id"))

    lines: Mapped[list["JournalEntryLine"]] = relationship("JournalEntryLine", back_populates="entry")

    def __repr__(self):
        return f"<JournalEntry {self.number}>"


class JournalEntryLine(TenantModel):
    __tablename__ = "journal_entry_lines"

    entry_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("journal_entries.id"), nullable=False)
    account_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    debit_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    credit_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    partner_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))  # Customer or Vendor
    partner_type: Mapped[str | None] = mapped_column(String(20))  # "customer" or "vendor"

    entry: Mapped["JournalEntry"] = relationship("JournalEntry", back_populates="lines")
    account: Mapped["Account"] = relationship("Account", back_populates="journal_lines")
