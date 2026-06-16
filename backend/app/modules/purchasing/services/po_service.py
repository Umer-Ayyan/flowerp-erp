from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone
import uuid

from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem, POStatus
from app.modules.purchasing.schemas.purchase_order import POCreate, POUpdate
from app.modules.inventory.models.stock import StockLevel
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class PurchaseOrderService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: POCreate, created_by: uuid.UUID) -> PurchaseOrder:
        number = await generate_number(self.db, "purchase_order", self.org_id, "purchase_orders")

        subtotal = 0
        tax_total = 0
        items_data = []

        for item in data.items:
            line = item.quantity_ordered * item.unit_price
            disc = line * (item.discount_percent / 100)
            line_after_disc = line - disc
            tax = line_after_disc * (item.tax_percent / 100)
            line_total = line_after_disc + tax
            subtotal += line_after_disc
            tax_total += tax
            items_data.append({**item.model_dump(), "tax_amount": tax, "line_total": line_total})

        total = subtotal + tax_total + data.freight_charges

        po = PurchaseOrder(
            organization_id=self.org_id,
            number=number,
            vendor_id=data.vendor_id,
            warehouse_id=data.warehouse_id,
            status=POStatus.DRAFT,
            order_date=data.order_date,
            expected_date=data.expected_date,
            subtotal=subtotal,
            tax_amount=tax_total,
            freight_charges=data.freight_charges,
            total_amount=total,
            currency=data.currency,
            reference=data.reference,
            notes=data.notes,
            terms=data.terms,
            created_by=created_by,
        )
        self.db.add(po)
        await self.db.flush()

        for item_d in items_data:
            poi = PurchaseOrderItem(
                organization_id=self.org_id,
                order_id=po.id,
                **item_d,
            )
            self.db.add(poi)

        await self.db.commit()
        await self.db.refresh(po, ["items"])
        return po

    async def get(self, po_id: uuid.UUID) -> PurchaseOrder:
        result = await self.db.execute(
            select(PurchaseOrder).where(
                PurchaseOrder.id == po_id,
                PurchaseOrder.organization_id == self.org_id,
                PurchaseOrder.is_deleted == False,
            )
        )
        po = result.scalar_one_or_none()
        if not po:
            raise NotFoundError("PurchaseOrder", str(po_id))
        await self.db.refresh(po, ["items"])
        return po

    async def list(self, params: PaginationParams, status: POStatus = None):
        query = select(PurchaseOrder).where(
            PurchaseOrder.organization_id == self.org_id,
            PurchaseOrder.is_deleted == False,
        ).order_by(PurchaseOrder.created_at.desc())
        if status:
            query = query.where(PurchaseOrder.status == status)
        if params.search:
            query = query.where(PurchaseOrder.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)

    async def submit(self, po_id: uuid.UUID) -> PurchaseOrder:
        po = await self.get(po_id)
        if po.status != POStatus.DRAFT:
            raise BusinessRuleError("Only DRAFT orders can be submitted")
        po.status = POStatus.SUBMITTED
        await self.db.commit()
        return po

    async def approve(self, po_id: uuid.UUID, approved_by: uuid.UUID) -> PurchaseOrder:
        po = await self.get(po_id)
        if po.status not in [POStatus.SUBMITTED, POStatus.DRAFT]:
            raise BusinessRuleError("Only SUBMITTED orders can be approved")
        po.status = POStatus.APPROVED
        po.approved_by = approved_by
        await self.db.commit()
        return po

    async def cancel(self, po_id: uuid.UUID) -> PurchaseOrder:
        po = await self.get(po_id)
        if po.status in [POStatus.RECEIVED, POStatus.INVOICED]:
            raise BusinessRuleError("Cannot cancel a fully received order")
        po.status = POStatus.CANCELLED
        await self.db.commit()
        return po

    async def update(self, po_id: uuid.UUID, data: POUpdate) -> PurchaseOrder:
        po = await self.get(po_id)
        if po.status not in [POStatus.DRAFT, POStatus.SUBMITTED]:
            raise BusinessRuleError("Only DRAFT or SUBMITTED orders can be edited")
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(po, field, value)
        await self.db.commit()
        await self.db.refresh(po)
        return po
