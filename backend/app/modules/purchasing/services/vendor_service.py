from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.purchasing.models.vendor import Vendor
from app.modules.purchasing.schemas.vendor import VendorCreate, VendorUpdate
from app.shared.exceptions import DuplicateError, NotFoundError
from app.shared.utils.pagination import PaginationParams, paginate


class VendorService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: VendorCreate) -> Vendor:
        existing = await self.db.execute(
            select(Vendor).where(
                Vendor.code == data.code,
                Vendor.organization_id == self.org_id,
                Vendor.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Vendor", "code")

        vendor = Vendor(organization_id=self.org_id, **data.model_dump())
        self.db.add(vendor)
        await self.db.commit()
        await self.db.refresh(vendor)
        return vendor

    async def get(self, vendor_id: uuid.UUID) -> Vendor:
        result = await self.db.execute(
            select(Vendor).where(
                Vendor.id == vendor_id,
                Vendor.organization_id == self.org_id,
                Vendor.is_deleted == False,
            )
        )
        vendor = result.scalar_one_or_none()
        if not vendor:
            raise NotFoundError("Vendor", str(vendor_id))
        return vendor

    async def list(self, params: PaginationParams):
        query = select(Vendor).where(
            Vendor.organization_id == self.org_id,
            Vendor.is_deleted == False,
        )
        if params.search:
            query = query.where(
                (Vendor.name.ilike(f"%{params.search}%"))
                | (Vendor.code.ilike(f"%{params.search}%"))
                | (Vendor.phone.ilike(f"%{params.search}%"))
            )
        return await paginate(self.db, query, params)

    async def update(self, vendor_id: uuid.UUID, data: VendorUpdate) -> Vendor:
        vendor = await self.get(vendor_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(vendor, field, value)
        await self.db.commit()
        await self.db.refresh(vendor)
        return vendor

    async def delete(self, vendor_id: uuid.UUID) -> None:
        vendor = await self.get(vendor_id)
        vendor.is_deleted = True
        await self.db.commit()
