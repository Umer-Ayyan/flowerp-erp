from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.schemas.warehouse import WarehouseCreate, WarehouseUpdate
from app.shared.exceptions import DuplicateError, NotFoundError


class WarehouseService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create_warehouse(self, data: WarehouseCreate) -> Warehouse:
        existing = await self.db.execute(
            select(Warehouse).where(
                Warehouse.code == data.code,
                Warehouse.organization_id == self.org_id,
                Warehouse.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Warehouse", "code")

        if data.is_default:
            result = await self.db.execute(
                select(Warehouse).where(
                    Warehouse.organization_id == self.org_id,
                    Warehouse.is_default == True,
                    Warehouse.is_deleted == False,
                )
            )
            for w in result.scalars().all():
                w.is_default = False

        warehouse = Warehouse(organization_id=self.org_id, **data.model_dump())
        self.db.add(warehouse)
        await self.db.commit()
        await self.db.refresh(warehouse)
        return warehouse

    async def get_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        result = await self.db.execute(
            select(Warehouse).where(
                Warehouse.id == warehouse_id,
                Warehouse.organization_id == self.org_id,
                Warehouse.is_deleted == False,
            )
        )
        warehouse = result.scalar_one_or_none()
        if not warehouse:
            raise NotFoundError("Warehouse", str(warehouse_id))
        return warehouse

    async def list_warehouses(self) -> list[Warehouse]:
        result = await self.db.execute(
            select(Warehouse).where(
                Warehouse.organization_id == self.org_id,
                Warehouse.is_deleted == False,
            )
        )
        return result.scalars().all()

    async def update_warehouse(self, warehouse_id: uuid.UUID, data: WarehouseUpdate) -> Warehouse:
        warehouse = await self.get_warehouse(warehouse_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(warehouse, field, value)
        await self.db.commit()
        await self.db.refresh(warehouse)
        return warehouse
