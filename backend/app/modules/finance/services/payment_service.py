from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.finance.models.payment import Payment, PaymentStatus
from app.modules.finance.schemas.payment import PaymentCreate
from app.modules.sales.models.invoice import Invoice, InvoiceStatus
from app.shared.exceptions import NotFoundError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class PaymentService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: PaymentCreate, created_by: uuid.UUID) -> Payment:
        number = await generate_number(self.db, "payment", self.org_id, "payments")

        payment = Payment(
            organization_id=self.org_id,
            number=number,
            status=PaymentStatus.PENDING,
            created_by=created_by,
            **data.model_dump(),
        )
        self.db.add(payment)
        await self.db.flush()

        if data.invoice_id:
            invoice_result = await self.db.execute(
                select(Invoice).where(
                    Invoice.id == data.invoice_id,
                    Invoice.organization_id == self.org_id,
                )
            )
            invoice = invoice_result.scalar_one_or_none()
            if invoice:
                invoice.paid_amount = float(invoice.paid_amount) + data.amount
                invoice.balance_due = float(invoice.total_amount) - float(invoice.paid_amount)
                if invoice.balance_due <= 0:
                    invoice.status = InvoiceStatus.PAID
                    invoice.balance_due = 0
                else:
                    invoice.status = InvoiceStatus.PARTIALLY_PAID

        payment.status = PaymentStatus.CONFIRMED
        await self.db.commit()
        await self.db.refresh(payment)

        from app.modules.finance.services.gl_service import GLService

        gl = GLService(self.db, self.org_id)
        if data.payment_type == "receipt":
            await gl.post_payment_receipt(payment, created_by)

        return payment

    async def get(self, payment_id: uuid.UUID) -> Payment:
        result = await self.db.execute(
            select(Payment).where(
                Payment.id == payment_id,
                Payment.organization_id == self.org_id,
                Payment.is_deleted == False,
            )
        )
        payment = result.scalar_one_or_none()
        if not payment:
            raise NotFoundError("Payment", str(payment_id))
        return payment

    async def list(self, params: PaginationParams, partner_type: str = None):
        query = (
            select(Payment)
            .where(
                Payment.organization_id == self.org_id,
                Payment.is_deleted == False,
            )
            .order_by(Payment.payment_date.desc())
        )
        if partner_type:
            query = query.where(Payment.partner_type == partner_type)
        if params.search:
            query = query.where(Payment.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)

    async def get_customer_ledger(self, customer_id: uuid.UUID) -> dict:
        invoices_result = await self.db.execute(
            select(Invoice)
            .where(
                Invoice.customer_id == customer_id,
                Invoice.organization_id == self.org_id,
                Invoice.is_deleted == False,
            )
            .order_by(Invoice.invoice_date)
        )
        invoices = invoices_result.scalars().all()

        payments_result = await self.db.execute(
            select(Payment)
            .where(
                Payment.partner_id == customer_id,
                Payment.partner_type == "customer",
                Payment.organization_id == self.org_id,
                Payment.is_deleted == False,
            )
            .order_by(Payment.payment_date)
        )
        payments = payments_result.scalars().all()

        total_invoiced = sum(float(i.total_amount) for i in invoices)
        total_paid = sum(float(p.amount) for p in payments)

        return {
            "customer_id": str(customer_id),
            "total_invoiced": total_invoiced,
            "total_paid": total_paid,
            "balance": total_invoiced - total_paid,
            "invoices": invoices,
            "payments": payments,
        }
