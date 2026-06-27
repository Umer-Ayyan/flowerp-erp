from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.inventory.models.product import Product
from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.models.stock import (
    StockLevel,
    StockMovement,
    MovementType,
    StockAdjustment,
    StockAdjustmentItem,
)
from app.modules.inventory.schemas.stock import StockAdjustmentCreate
from app.shared.exceptions import InsufficientStockError
from app.shared.utils.numbering import generate_number


class StockService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def get_stock_level(self, product_id: uuid.UUID, warehouse_id: uuid.UUID) -> StockLevel:
        result = await self.db.execute(
            select(StockLevel).where(
                StockLevel.product_id == product_id,
                StockLevel.warehouse_id == warehouse_id,
                StockLevel.organization_id == self.org_id,
            )
        )
        stock = result.scalar_one_or_none()
        if not stock:
            stock = StockLevel(
                organization_id=self.org_id,
                product_id=product_id,
                warehouse_id=warehouse_id,
                quantity_on_hand=0,
                quantity_reserved=0,
                quantity_incoming=0,
                average_cost=0,
            )
            self.db.add(stock)
            await self.db.flush()
        return stock

    async def add_stock(
        self,
        product_id: uuid.UUID,
        warehouse_id: uuid.UUID,
        quantity: float,
        unit_cost: float = 0,
        movement_type: MovementType = MovementType.IN,
        reference_type: str = None,
        reference_id: uuid.UUID = None,
        reference_number: str = None,
        notes: str = None,
        created_by: uuid.UUID = None,
    ) -> StockMovement:
        stock = await self.get_stock_level(product_id, warehouse_id)
        qty_before = float(stock.quantity_on_hand)

        if unit_cost > 0 and float(stock.average_cost) > 0:
            total_value = (qty_before * float(stock.average_cost)) + (quantity * unit_cost)
            new_qty = qty_before + quantity
            stock.average_cost = total_value / new_qty if new_qty > 0 else unit_cost
        elif unit_cost > 0:
            stock.average_cost = unit_cost

        stock.quantity_on_hand = qty_before + quantity
        qty_after = float(stock.quantity_on_hand)

        movement = StockMovement(
            organization_id=self.org_id,
            product_id=product_id,
            warehouse_id=warehouse_id,
            movement_type=movement_type,
            quantity=quantity,
            quantity_before=qty_before,
            quantity_after=qty_after,
            unit_cost=unit_cost or float(stock.average_cost),
            reference_type=reference_type,
            reference_id=reference_id,
            reference_number=reference_number,
            notes=notes,
            created_by=created_by,
        )
        self.db.add(movement)
        return movement

    async def deduct_stock(
        self,
        product_id: uuid.UUID,
        warehouse_id: uuid.UUID,
        quantity: float,
        movement_type: MovementType = MovementType.OUT,
        reference_type: str = None,
        reference_id: uuid.UUID = None,
        reference_number: str = None,
        notes: str = None,
        created_by: uuid.UUID = None,
    ) -> StockMovement:
        stock = await self.get_stock_level(product_id, warehouse_id)
        qty_before = float(stock.quantity_on_hand)

        warehouse = await self.db.get(Warehouse, warehouse_id)
        if not warehouse.allows_negative_stock and qty_before < quantity:
            product = await self.db.get(Product, product_id)
            raise InsufficientStockError(product.name, qty_before, quantity)

        stock.quantity_on_hand = qty_before - quantity
        qty_after = float(stock.quantity_on_hand)

        movement = StockMovement(
            organization_id=self.org_id,
            product_id=product_id,
            warehouse_id=warehouse_id,
            movement_type=movement_type,
            quantity=-quantity,
            quantity_before=qty_before,
            quantity_after=qty_after,
            unit_cost=float(stock.average_cost),
            reference_type=reference_type,
            reference_id=reference_id,
            reference_number=reference_number,
            notes=notes,
            created_by=created_by,
        )
        self.db.add(movement)
        return movement

    async def reserve_stock(self, product_id: uuid.UUID, warehouse_id: uuid.UUID, quantity: float) -> None:
        stock = await self.get_stock_level(product_id, warehouse_id)
        available = float(stock.quantity_on_hand) - float(stock.quantity_reserved)

        warehouse = await self.db.get(Warehouse, warehouse_id)
        if not warehouse.allows_negative_stock and available < quantity:
            product = await self.db.get(Product, product_id)
            raise InsufficientStockError(product.name, available, quantity)

        stock.quantity_reserved = float(stock.quantity_reserved) + quantity

    async def release_reservation(self, product_id: uuid.UUID, warehouse_id: uuid.UUID, quantity: float) -> None:
        stock = await self.get_stock_level(product_id, warehouse_id)
        stock.quantity_reserved = max(0, float(stock.quantity_reserved) - quantity)

    async def create_adjustment(self, data: StockAdjustmentCreate, created_by: uuid.UUID) -> StockAdjustment:
        number = await generate_number(self.db, "stock_adjustment", self.org_id, "stock_adjustments")
        adjustment = StockAdjustment(
            organization_id=self.org_id,
            number=number,
            warehouse_id=data.warehouse_id,
            reason=data.reason,
            notes=data.notes,
            created_by=created_by,
        )
        self.db.add(adjustment)
        await self.db.flush()

        for item_data in data.items:
            stock = await self.get_stock_level(item_data.product_id, data.warehouse_id)
            qty_system = float(stock.quantity_on_hand)
            qty_actual = item_data.quantity_actual
            difference = qty_actual - qty_system

            adj_item = StockAdjustmentItem(
                organization_id=self.org_id,
                adjustment_id=adjustment.id,
                product_id=item_data.product_id,
                quantity_system=qty_system,
                quantity_actual=qty_actual,
                difference=difference,
                unit_cost=item_data.unit_cost or float(stock.average_cost),
                notes=item_data.notes,
            )
            self.db.add(adj_item)

            if difference > 0:
                await self.add_stock(
                    item_data.product_id,
                    data.warehouse_id,
                    difference,
                    unit_cost=item_data.unit_cost or float(stock.average_cost),
                    movement_type=MovementType.ADJUSTMENT_IN,
                    reference_type="stock_adjustment",
                    reference_id=adjustment.id,
                    reference_number=number,
                    created_by=created_by,
                )
            elif difference < 0:
                await self.deduct_stock(
                    item_data.product_id,
                    data.warehouse_id,
                    abs(difference),
                    movement_type=MovementType.ADJUSTMENT_OUT,
                    reference_type="stock_adjustment",
                    reference_id=adjustment.id,
                    reference_number=number,
                    created_by=created_by,
                )

        await self.db.commit()
        return adjustment

    async def list_stock_levels(self, warehouse_id: uuid.UUID = None) -> list[StockLevel]:
        from sqlalchemy.orm import selectinload

        query = (
            select(StockLevel)
            .options(
                selectinload(StockLevel.product),
                selectinload(StockLevel.warehouse),
            )
            .where(
                StockLevel.organization_id == self.org_id,
                StockLevel.is_deleted == False,
            )
        )
        if warehouse_id:
            query = query.where(StockLevel.warehouse_id == warehouse_id)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_stock_movements(
        self, product_id: uuid.UUID = None, warehouse_id: uuid.UUID = None, limit: int = 100
    ) -> list[StockMovement]:
        query = (
            select(StockMovement)
            .where(
                StockMovement.organization_id == self.org_id,
            )
            .order_by(StockMovement.created_at.desc())
            .limit(limit)
        )
        if product_id:
            query = query.where(StockMovement.product_id == product_id)
        if warehouse_id:
            query = query.where(StockMovement.warehouse_id == warehouse_id)
        result = await self.db.execute(query)
        return result.scalars().all()
