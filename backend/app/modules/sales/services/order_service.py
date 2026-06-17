from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.sales.models.order import SalesOrder, SalesOrderItem, SalesOrderStatus
from app.modules.sales.schemas.order import SOCreate, SOUpdate
from app.modules.inventory.services.stock_service import StockService
from app.modules.inventory.models.stock import MovementType
from app.modules.inventory.models.product import Product
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class SalesOrderService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: SOCreate, created_by: uuid.UUID) -> SalesOrder:
        number = await generate_number(self.db, "sales_order", self.org_id, "sales_orders")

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
            items_data.append({
                **item.model_dump(),
                "discount_amount": disc,
                "tax_amount": tax,
                "line_total": line_total,
            })

        overall_disc = subtotal * (data.discount_percent / 100)
        total = subtotal - overall_disc + tax_total + data.freight_charges

        order = SalesOrder(
            organization_id=self.org_id,
            number=number,
            customer_id=data.customer_id,
            warehouse_id=data.warehouse_id,
            status=SalesOrderStatus.DRAFT,
            order_date=data.order_date,
            expected_delivery_date=data.expected_delivery_date,
            delivery_address_id=data.delivery_address_id,
            delivery_notes=data.delivery_notes,
            subtotal=subtotal,
            discount_amount=overall_disc,
            discount_percent=data.discount_percent,
            tax_amount=tax_total,
            freight_charges=data.freight_charges,
            total_amount=total,
            salesman_id=data.salesman_id,
            route_id=data.route_id,
            pricelist_id=data.pricelist_id,
            reference=data.reference,
            notes=data.notes,
            created_by=created_by,
        )
        self.db.add(order)
        await self.db.flush()

        for item_d in items_data:
            soi = SalesOrderItem(
                organization_id=self.org_id,
                order_id=order.id,
                **item_d,
            )
            self.db.add(soi)

        await self.db.commit()
        await self.db.refresh(order, ["items"])
        return order

    async def get(self, order_id: uuid.UUID) -> SalesOrder:
        result = await self.db.execute(
            select(SalesOrder).where(
                SalesOrder.id == order_id,
                SalesOrder.organization_id == self.org_id,
                SalesOrder.is_deleted == False,
            )
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundError("SalesOrder", str(order_id))
        await self.db.refresh(order, ["items"])
        return order

    async def list(self, params: PaginationParams, status: SalesOrderStatus = None):
        query = select(SalesOrder).where(
            SalesOrder.organization_id == self.org_id,
            SalesOrder.is_deleted == False,
        ).order_by(SalesOrder.created_at.desc())
        if status:
            query = query.where(SalesOrder.status == status)
        if params.search:
            query = query.where(SalesOrder.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)

    async def confirm(self, order_id: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.DRAFT:
            raise BusinessRuleError("Only DRAFT orders can be confirmed")
        order.status = SalesOrderStatus.CONFIRMED

        stock_service = StockService(self.db, self.org_id)
        await self.db.refresh(order, ["items"])
        for item in order.items:
            product = await self.db.get(Product, item.product_id)
            if product and product.track_stock:
                await stock_service.reserve_stock(
                    item.product_id, order.warehouse_id, float(item.quantity_ordered)
                )

        await self.db.commit()
        return order

    async def approve(self, order_id: uuid.UUID, approved_by: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.CONFIRMED:
            raise BusinessRuleError("Only CONFIRMED orders can be approved")
        order.status = SalesOrderStatus.APPROVED
        order.approved_by = approved_by
        await self.db.commit()
        return order

    async def start_picking(self, order_id: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.APPROVED:
            raise BusinessRuleError("Order must be APPROVED before picking")
        order.status = SalesOrderStatus.PICKING
        await self.db.commit()
        return order

    async def complete_picking(self, order_id: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.PICKING:
            raise BusinessRuleError("Order must be in PICKING status")
        order.status = SalesOrderStatus.PICKED
        await self.db.commit()
        return order

    async def dispatch(self, order_id: uuid.UUID, created_by: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.PICKED:
            raise BusinessRuleError("Order must be PICKED before dispatch")

        stock_service = StockService(self.db, self.org_id)
        await self.db.refresh(order, ["items"])
        for item in order.items:
            await stock_service.release_reservation(
                item.product_id, order.warehouse_id, float(item.quantity_ordered)
            )
            await stock_service.deduct_stock(
                product_id=item.product_id,
                warehouse_id=order.warehouse_id,
                quantity=float(item.quantity_ordered),
                movement_type=MovementType.OUT,
                reference_type="sales_order",
                reference_id=order.id,
                reference_number=order.number,
                created_by=created_by,
            )
            item.quantity_delivered = item.quantity_ordered

        order.status = SalesOrderStatus.DISPATCHED
        await self.db.commit()
        return order

    async def mark_delivered(self, order_id: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status != SalesOrderStatus.DISPATCHED:
            raise BusinessRuleError("Order must be DISPATCHED before delivery")
        order.status = SalesOrderStatus.DELIVERED
        from datetime import date
        order.delivery_date = date.today()
        await self.db.commit()
        return order

    async def cancel(self, order_id: uuid.UUID) -> SalesOrder:
        order = await self.get(order_id)
        if order.status in [SalesOrderStatus.DISPATCHED, SalesOrderStatus.DELIVERED, SalesOrderStatus.INVOICED]:
            raise BusinessRuleError("Cannot cancel a dispatched or delivered order")

        if order.status in [SalesOrderStatus.CONFIRMED, SalesOrderStatus.APPROVED, SalesOrderStatus.PICKING, SalesOrderStatus.PICKED]:
            stock_service = StockService(self.db, self.org_id)
            await self.db.refresh(order, ["items"])
            for item in order.items:
                await stock_service.release_reservation(
                    item.product_id, order.warehouse_id, float(item.quantity_ordered)
                )

        order.status = SalesOrderStatus.CANCELLED
        await self.db.commit()
        return order
