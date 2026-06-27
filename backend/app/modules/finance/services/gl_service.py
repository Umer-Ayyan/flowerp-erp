"""
Automatic GL posting service.
Called after key business events to create balanced journal entries.
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date
import uuid

from app.modules.finance.models.account import Account, AccountType
from app.modules.finance.schemas.account import JournalEntryCreate, JournalLineCreate
from app.modules.finance.services.account_service import AccountService


class GLService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def _get_account_by_code(self, code: str) -> Account | None:
        result = await self.db.execute(
            select(Account).where(
                Account.code == code,
                Account.organization_id == self.org_id,
                Account.is_active,
            )
        )
        return result.scalar_one_or_none()

    async def _get_default_accounts(self):
        """Get default accounts by type as fallback."""
        accounts = {}
        type_map = {
            "ar": ("1200", AccountType.ASSET),
            "revenue": ("4000", AccountType.REVENUE),
            "cash": ("1100", AccountType.ASSET),
            "ap": ("2100", AccountType.LIABILITY),
            "inventory": ("1300", AccountType.ASSET),
            "cogs": ("5000", AccountType.EXPENSE),
        }
        for key, (code, acc_type) in type_map.items():
            acc = await self._get_account_by_code(code)
            if not acc:
                # fallback: find any account of this type
                result = await self.db.execute(
                    select(Account)
                    .where(
                        Account.organization_id == self.org_id,
                        Account.type == acc_type,
                        Account.is_active,
                        Account.parent_id is None,
                    )
                    .limit(1)
                )
                acc = result.scalar_one_or_none()
            accounts[key] = acc
        return accounts

    async def post_invoice(self, invoice, created_by: uuid.UUID):
        """
        Invoice posted:
        DR Accounts Receivable (1200)  — total_amount
        CR Sales Revenue (4000)         — subtotal + freight
        CR Tax Payable (2200)           — tax_amount
        """
        accs = await self._get_default_accounts()
        ar = accs.get("ar")
        revenue = accs.get("revenue")
        if not ar or not revenue:
            return  # accounts not set up yet, skip silently

        # Get or create tax payable account
        tax_acc = await self._get_account_by_code("2200")

        lines = [
            JournalLineCreate(
                account_id=ar.id,
                description=f"Invoice {invoice.number} - AR",
                debit_amount=float(invoice.total_amount),
                credit_amount=0,
            ),
            JournalLineCreate(
                account_id=revenue.id,
                description=f"Invoice {invoice.number} - Revenue",
                debit_amount=0,
                credit_amount=float(invoice.subtotal) + float(invoice.freight_charges or 0),
            ),
        ]

        if tax_acc and float(invoice.tax_amount or 0) > 0:
            lines.append(
                JournalLineCreate(
                    account_id=tax_acc.id,
                    description=f"Invoice {invoice.number} - GST",
                    debit_amount=0,
                    credit_amount=float(invoice.tax_amount),
                )
            )
        else:
            # add tax to revenue if no tax account
            lines[1] = JournalLineCreate(
                account_id=revenue.id,
                description=f"Invoice {invoice.number} - Revenue",
                debit_amount=0,
                credit_amount=float(invoice.total_amount),
            )

        await self._post(
            entry_date=invoice.invoice_date,
            description=f"Sales Invoice {invoice.number}",
            reference_type="invoice",
            reference_id=invoice.id,
            reference_number=invoice.number,
            lines=lines,
            created_by=created_by,
        )

    async def post_payment_receipt(self, payment, created_by: uuid.UUID):
        """
        Customer payment received:
        DR Cash/Bank (1100)             — amount
        CR Accounts Receivable (1200)   — amount
        """
        accs = await self._get_default_accounts()
        cash = accs.get("cash")
        ar = accs.get("ar")
        if not cash or not ar:
            return

        await self._post(
            entry_date=payment.payment_date,
            description=f"Payment Receipt {payment.number}",
            reference_type="payment",
            reference_id=payment.id,
            reference_number=payment.number,
            lines=[
                JournalLineCreate(
                    account_id=cash.id, description="Cash received", debit_amount=float(payment.amount), credit_amount=0
                ),
                JournalLineCreate(
                    account_id=ar.id, description="AR cleared", debit_amount=0, credit_amount=float(payment.amount)
                ),
            ],
            created_by=created_by,
        )

    async def post_grn(self, grn, created_by: uuid.UUID):
        """
        Goods received:
        DR Inventory (1300)             — total value
        CR Accounts Payable (2100)      — total value
        """
        accs = await self._get_default_accounts()
        inventory = accs.get("inventory")
        ap = accs.get("ap")
        if not inventory or not ap:
            return

        total = float(getattr(grn, "total_amount", 0) or 0)
        if total <= 0:
            return

        await self._post(
            entry_date=getattr(grn, "receipt_date", date.today()),
            description=f"GRN {grn.number} - Stock Received",
            reference_type="grn",
            reference_id=grn.id,
            reference_number=grn.number,
            lines=[
                JournalLineCreate(
                    account_id=inventory.id, description="Inventory received", debit_amount=total, credit_amount=0
                ),
                JournalLineCreate(
                    account_id=ap.id, description="AP - vendor payable", debit_amount=0, credit_amount=total
                ),
            ],
            created_by=created_by,
        )

    async def _post(self, entry_date, description, reference_type, reference_id, reference_number, lines, created_by):
        try:
            data = JournalEntryCreate(
                entry_date=entry_date,
                description=description,
                reference_type=reference_type,
                reference_id=reference_id,
                reference_number=reference_number,
                lines=lines,
            )
            svc = AccountService(self.db, self.org_id)
            entry = await svc.create_journal_entry(data, created_by)
            await svc.post_journal_entry(entry.id, created_by)
        except Exception:
            pass  # GL posting failure should not roll back the business transaction
