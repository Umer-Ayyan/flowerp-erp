from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.purchasing.models.grn import GoodsReceipt, GoodsReceiptItem, GRNStatus
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem, POStatus
from app.modules.purchasing.schemas.grn import GRNCreate
from app.modules.inventory.services.stock_service import StockService
from app.modules.inventory.models.stock import MovementType
from app.shared.exceptions import NotFoundError, BusinessRuleError
from app.shared.utils.numbering import generate_number
from app.shared.utils.pagination import PaginationParams, paginate


class GRNService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: GRNCreate, created_by: uuid.UUID) -> GoodsReceipt:
        if data.purchase_order_id:
            po_result = await self.db.execute(
                select(PurchaseOrder).where(
                    PurchaseOrder.id == data.purchase_order_id,
                    PurchaseOrder.organization_id == self.org_id,
                )
            )
            po = po_result.scalar_one_or_none()
            if not po:
                raise NotFoundError("PurchaseOrder", str(data.purchase_order_id))
            if po.status not in [POStatus.APPROVED, POStatus.SENT, POStatus.PARTIALLY_RECEIVED]:
                raise BusinessRuleError("Purchase Order must be approved before receiving goods")

        number = await generate_number(self.db, "goods_receipt", self.org_id, "goods_receipts")

        grn = GoodsReceipt(
            organization_id=self.org_id,
            number=number,
            purchase_order_id=data.purchase_order_id,
            vendor_id=data.vendor_id,
            warehouse_id=data.warehouse_id,
            status=GRNStatus.DRAFT,
            receipt_date=data.receipt_date,
            vendor_invoice_number=data.vendor_invoice_number,
            vendor_invoice_date=data.vendor_invoice_date,
            notes=data.notes,
            created_by=created_by,
        )
        self.db.add(grn)
        await self.db.flush()

        for item_data in data.items:
            grn_item = GoodsReceiptItem(
                organization_id=self.org_id,
                receipt_id=grn.id,
                product_id=item_data.product_id,
                po_item_id=item_data.po_item_id,
                quantity_ordered=item_data.quantity_ordered,
                quantity_received=item_data.quantity_received,
                quantity_accepted=item_data.quantity_received,
                unit_price=item_data.unit_price,
                expiry_date=item_data.expiry_date,
                batch_number=item_data.batch_number,
                location_id=item_data.location_id,
                notes=item_data.notes,
            )
            self.db.add(grn_item)

        await self.db.commit()
        await self.db.refresh(grn, ["items"])
        return grn

    async def confirm(self, grn_id: uuid.UUID, created_by: uuid.UUID) -> GoodsReceipt:
        """Confirm GRN — actually posts stock movements."""
        grn_result = await self.db.execute(
            select(GoodsReceipt).where(
                GoodsReceipt.id == grn_id,
                GoodsReceipt.organization_id == self.org_id,
            )
        )
        grn = grn_result.scalar_one_or_none()
        if not grn:
            raise NotFoundError("GoodsReceipt", str(grn_id))
        if grn.status != GRNStatus.DRAFT:
            raise BusinessRuleError("Only DRAFT receipts can be confirmed")

        await self.db.refresh(grn, ["items"])
        stock_service = StockService(self.db, self.org_id)

        for item in grn.items:
            await stock_service.add_stock(
                product_id=item.product_id,
                warehouse_id=grn.warehouse_id,
                quantity=float(item.quantity_accepted),
                unit_cost=float(item.unit_price),
                movement_type=MovementType.IN,
                reference_type="goods_receipt",
                reference_id=grn.id,
                reference_number=grn.number,
                created_by=created_by,
            )
            if item.po_item_id:
                po_item_result = await self.db.execute(
                    select(PurchaseOrderItem).where(PurchaseOrderItem.id == item.po_item_id)
                )
                po_item = po_item_result.scalar_one_or_none()
                if po_item:
                    po_item.quantity_received = float(po_item.quantity_received) + float(item.quantity_accepted)

        grn.status = GRNStatus.ACCEPTED

        if grn.purchase_order_id:
            po_result = await self.db.execute(
                select(PurchaseOrder).where(PurchaseOrder.id == grn.purchase_order_id)
            )
            po = po_result.scalar_one_or_none()
            if po:
                await self.db.refresh(po, ["items"])
                all_received = all(
                    float(i.quantity_received) >= float(i.quantity_ordered) for i in po.items
                )
                po.status = POStatus.RECEIVED if all_received else POStatus.PARTIALLY_RECEIVED

        await self.db.commit()

        from app.modules.finance.services.gl_service import GLService
        await GLService(self.db, self.org_id).post_grn(grn, created_by)

        return grn

    async def get(self, grn_id: uuid.UUID) -> GoodsReceipt:
        result = await self.db.execute(
            select(GoodsReceipt).where(
                GoodsReceipt.id == grn_id,
                GoodsReceipt.organization_id == self.org_id,
            )
        )
        grn = result.scalar_one_or_none()
        if not grn:
            raise NotFoundError("GoodsReceipt", str(grn_id))
        await self.db.refresh(grn, ["items"])
        return grn

    async def list(self, params: PaginationParams):
        query = select(GoodsReceipt).where(
            GoodsReceipt.organization_id == self.org_id,
            GoodsReceipt.is_deleted == False,
        ).order_by(GoodsReceipt.created_at.desc())
        if params.search:
            query = query.where(GoodsReceipt.number.ilike(f"%{params.search}%"))
        return await paginate(self.db, query, params)
