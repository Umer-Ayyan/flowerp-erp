"""
Seed a standard Chart of Accounts for a new organisation.
Called once during registration; idempotent (skips if accounts already exist).
"""
import uuid
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.modules.finance.models.account import Account, AccountType, AccountSubType

log = logging.getLogger(__name__)

# Standard accounts: (code, name, type, sub_type)
STANDARD_ACCOUNTS: list[tuple[str, str, AccountType, AccountSubType | None]] = [
    # ── Assets ────────────────────────────────────────────────────────────────
    ("1000", "Cash",                    AccountType.ASSET,     AccountSubType.CASH),
    ("1010", "Bank Account",            AccountType.ASSET,     AccountSubType.BANK),
    ("1100", "Accounts Receivable",     AccountType.ASSET,     AccountSubType.ACCOUNTS_RECEIVABLE),
    ("1200", "Inventory",               AccountType.ASSET,     AccountSubType.INVENTORY),
    ("1500", "Fixed Assets",            AccountType.ASSET,     AccountSubType.FIXED_ASSET),
    # ── Liabilities ───────────────────────────────────────────────────────────
    ("2000", "Accounts Payable",        AccountType.LIABILITY,  AccountSubType.ACCOUNTS_PAYABLE),
    ("2100", "Tax Payable",             AccountType.LIABILITY,  AccountSubType.TAX_PAYABLE),
    ("2200", "Short-Term Loans",        AccountType.LIABILITY,  AccountSubType.SHORT_TERM_LOAN),
    # ── Equity ────────────────────────────────────────────────────────────────
    ("3000", "Share Capital",           AccountType.EQUITY,     AccountSubType.SHARE_CAPITAL),
    ("3100", "Retained Earnings",       AccountType.EQUITY,     AccountSubType.RETAINED_EARNINGS),
    # ── Revenue ───────────────────────────────────────────────────────────────
    ("4000", "Sales Revenue",           AccountType.REVENUE,    AccountSubType.SALES_REVENUE),
    ("4100", "Other Income",            AccountType.REVENUE,    AccountSubType.OTHER_INCOME),
    # ── Expenses ──────────────────────────────────────────────────────────────
    ("5000", "Cost of Goods Sold",      AccountType.EXPENSE,    AccountSubType.COST_OF_GOODS_SOLD),
    ("5100", "Operating Expenses",      AccountType.EXPENSE,    AccountSubType.OPERATING_EXPENSE),
    ("5200", "Payroll Expense",         AccountType.EXPENSE,    AccountSubType.PAYROLL_EXPENSE),
]


async def seed_chart_of_accounts(db: AsyncSession, organization_id: uuid.UUID) -> int:
    """Insert default accounts for *organization_id*. Returns count inserted (0 if already seeded)."""
    # Fetch codes that already exist so we can skip them (idempotent)
    existing_result = await db.execute(
        select(Account.code).where(
            Account.organization_id == organization_id,
            Account.is_deleted == False,
        )
    )
    existing_codes = {row[0] for row in existing_result.all()}

    inserted = 0
    for code, name, acct_type, sub_type in STANDARD_ACCOUNTS:
        if code in existing_codes:
            continue
        db.add(Account(
            organization_id=organization_id,
            code=code,
            name=name,
            type=acct_type,
            sub_type=sub_type,
            is_system=True,
            is_active=True,
            opening_balance=0,
            currency="PKR",
        ))
        inserted += 1

    log.info("Seeded %d default accounts for org %s", inserted, organization_id)
    return inserted
