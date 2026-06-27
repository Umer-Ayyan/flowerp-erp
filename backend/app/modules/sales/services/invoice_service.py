from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date, timedelta
import uuid

from app.modules.sales.models.invoice import Invoice, InvoiceItem, InvoiceStatus
from app.modules.sales.models.order import SalesOrder, SalesOrderStatus
from app.modules.sales.schemas.invoice import InvoiceCreate
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class InvoiceService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_from_order(self, order_id: uuid.UUID, created_by: uuid.UUID) -> Invoice:
        order_result = await self.db.execute(
            select(SalesOrder).where(
                SalesOrder.id == order_id,
                SalesOrder.organization_id == self.org_id,
            )
        )
        order = order_result.scalar_one_or_none()
        if not order:
            raise NotFoundError("SalesOrder", str(order_id))
        if order.status not in [SalesOrderStatus.DELIVERED, SalesOrderStatus.DISPATCHED]:
            raise BusinessRuleError("Invoice can only be created for DELIVERED or DISPATCHED orders")

        await self.db.refresh(order, ["items", "customer"])
        number = await generate_number(self.db, "invoice", self.org_id, "invoices")
        due_date = date.today() + timedelta(days=getattr(order.customer, "payment_terms_days", 30))

        invoice = Invoice(
            organization_id=self.org_id,
            number=number,
            order_id=order_id,
            customer_id=order.customer_id,
            status=InvoiceStatus.ISSUED,
            invoice_date=date.today(),
            due_date=due_date,
            subtotal=float(order.subtotal),
            discount_amount=float(order.discount_amount),
            tax_amount=float(order.tax_amount),
            freight_charges=float(order.freight_charges),
            total_amount=float(order.total_amount),
            paid_amount=0,
            balance_due=float(order.total_amount),
            created_by=created_by,
        )
        self.db.add(invoice)
        await self.db.flush()

        for order_item in order.items:
            from app.modules.inventory.models.product import Product

            product = await self.db.get(Product, order_item.product_id)
            inv_item = InvoiceItem(
                organization_id=self.org_id,
                invoice_id=invoice.id,
                product_id=order_item.product_id,
                description=product.name if product else "Product",
                quantity=float(order_item.quantity_delivered or order_item.quantity_ordered),
                unit_price=float(order_item.unit_price),
                discount_percent=float(order_item.discount_percent),
                discount_amount=float(order_item.discount_amount),
                tax_percent=float(order_item.tax_percent),
                tax_amount=float(order_item.tax_amount),
                line_total=float(order_item.line_total),
            )
            self.db.add(inv_item)

        order.status = SalesOrderStatus.INVOICED
        await self.db.commit()
        await self.db.refresh(invoice, ["items", "customer"])

        from app.modules.finance.services.gl_service import GLService

        await GLService(self.db, self.org_id).post_invoice(invoice, created_by)

        return invoice

    async def create(self, data: InvoiceCreate, created_by: uuid.UUID) -> Invoice:
        number = await generate_number(self.db, "invoice", self.org_id, "invoices")
        subtotal = 0
        tax_total = 0
        items_data = []

        for item in data.items:
            line = item.quantity * item.unit_price
            disc = line * (item.discount_percent / 100)
            after_disc = line - disc
            tax = after_disc * (item.tax_percent / 100)
            line_total = after_disc + tax
            subtotal += after_disc
            tax_total += tax
            items_data.append(
                {**item.model_dump(), "discount_amount": disc, "tax_amount": tax, "line_total": line_total}
            )

        total = subtotal + tax_total + data.freight_charges

        invoice = Invoice(
            organization_id=self.org_id,
            number=number,
            order_id=data.order_id,
            customer_id=data.customer_id,
            status=InvoiceStatus.ISSUED,
            invoice_date=data.invoice_date,
            due_date=data.due_date,
            subtotal=subtotal,
            tax_amount=tax_total,
            freight_charges=data.freight_charges,
            total_amount=total,
            paid_amount=0,
            balance_due=total,
            currency=data.currency,
            notes=data.notes,
            terms=data.terms,
            created_by=created_by,
        )
        self.db.add(invoice)
        await self.db.flush()

        for item_d in items_data:
            self.db.add(InvoiceItem(organization_id=self.org_id, invoice_id=invoice.id, **item_d))

        await self.db.commit()
        await self.db.refresh(invoice, ["items", "customer"])

        from app.modules.finance.services.gl_service import GLService

        await GLService(self.db, self.org_id).post_invoice(invoice, created_by)

        return invoice

    async def get(self, invoice_id: uuid.UUID) -> Invoice:
        from sqlalchemy.orm import selectinload

        result = await self.db.execute(
            select(Invoice)
            .options(
                selectinload(Invoice.customer),
                selectinload(Invoice.items).selectinload(InvoiceItem.product),
            )
            .where(
                Invoice.id == invoice_id,
                Invoice.organization_id == self.org_id,
                Invoice.is_deleted == False,
            )
        )
        invoice = result.scalar_one_or_none()
        if not invoice:
            raise NotFoundError("Invoice", str(invoice_id))
        return invoice

    async def list(self, params: PaginationParams, status: InvoiceStatus = None):
        from sqlalchemy.orm import selectinload

        query = (
            select(Invoice)
            .options(selectinload(Invoice.customer))
            .where(
                Invoice.organization_id == self.org_id,
                Invoice.is_deleted == False,
            )
            .order_by(Invoice.created_at.desc())
        )
        if status:
            query = query.where(Invoice.status == status)
        if params.search:
            query = query.where(Invoice.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)

    async def cancel(self, invoice_id: uuid.UUID) -> Invoice:
        invoice = await self.get(invoice_id)
        if invoice.status in [InvoiceStatus.PAID]:
            raise BusinessRuleError("Cannot cancel a fully paid invoice")
        invoice.status = InvoiceStatus.CANCELLED
        await self.db.commit()
        return invoice
