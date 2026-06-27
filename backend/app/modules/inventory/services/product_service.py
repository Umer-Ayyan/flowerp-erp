from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.inventory.models.product import Product, ProductCategory, UnitOfMeasure
from app.modules.inventory.schemas.product import ProductCreate, ProductUpdate, CategoryCreate
from app.shared.exceptions import DuplicateError, NotFoundError
from app.shared.utils.pagination import PaginationParams, paginate, PaginatedResponse


class ProductService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def _get_or_create_default_uom(self) -> uuid.UUID:
        result = await self.db.execute(
            select(UnitOfMeasure)
            .where(
                UnitOfMeasure.organization_id == self.org_id,
                UnitOfMeasure.is_deleted == False,
            )
            .limit(1)
        )
        uom = result.scalar_one_or_none()
        if not uom:
            uom = UnitOfMeasure(organization_id=self.org_id, name="Piece", abbreviation="PCS", category="count")
            self.db.add(uom)
            await self.db.flush()
        return uom.id

    async def create_product(self, data: ProductCreate) -> Product:
        existing = await self.db.execute(
            select(Product).where(
                Product.sku == data.sku,
                Product.organization_id == self.org_id,
                Product.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Product", "SKU")

        uom_id = data.uom_id or await self._get_or_create_default_uom()
        product_data = data.model_dump()
        product_data["uom_id"] = uom_id
        product = Product(
            organization_id=self.org_id,
            **product_data,
        )
        self.db.add(product)
        await self.db.commit()
        await self.db.refresh(product)
        return product

    async def get_product(self, product_id: uuid.UUID) -> Product:
        result = await self.db.execute(
            select(Product).where(
                Product.id == product_id,
                Product.organization_id == self.org_id,
                Product.is_deleted == False,
            )
        )
        product = result.scalar_one_or_none()
        if not product:
            raise NotFoundError("Product", str(product_id))
        return product

    async def get_by_barcode(self, barcode: str) -> Product:
        result = await self.db.execute(
            select(Product).where(
                Product.barcode == barcode,
                Product.organization_id == self.org_id,
                Product.is_deleted == False,
            )
        )
        product = result.scalar_one_or_none()
        if not product:
            raise NotFoundError("Product", barcode)
        return product

    async def list_products(self, params: PaginationParams, category_id: uuid.UUID = None) -> PaginatedResponse:
        query = select(Product).where(
            Product.organization_id == self.org_id,
            Product.is_deleted == False,
        )
        if params.search:
            query = query.where(
                (Product.name.ilike(f"%{params.search}%"))
                | (Product.sku.ilike(f"%{params.search}%"))
                | (Product.barcode.ilike(f"%{params.search}%"))
            )
        if category_id:
            query = query.where(Product.category_id == category_id)

        return await paginate(self.db, query, params)

    async def update_product(self, product_id: uuid.UUID, data: ProductUpdate) -> Product:
        product = await self.get_product(product_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(product, field, value)
        await self.db.commit()
        await self.db.refresh(product)
        return product

    async def delete_product(self, product_id: uuid.UUID) -> None:
        product = await self.get_product(product_id)
        product.is_deleted = True
        await self.db.commit()

    async def create_category(self, data: CategoryCreate) -> ProductCategory:
        category = ProductCategory(organization_id=self.org_id, **data.model_dump())
        self.db.add(category)
        await self.db.commit()
        await self.db.refresh(category)
        return category

    async def list_categories(self) -> list[ProductCategory]:
        result = await self.db.execute(
            select(ProductCategory).where(
                ProductCategory.organization_id == self.org_id,
                ProductCategory.is_deleted == False,
            )
        )
        return result.scalars().all()

    async def create_uom(self, name: str, abbreviation: str, category: str) -> UnitOfMeasure:
        uom = UnitOfMeasure(
            organization_id=self.org_id,
            name=name,
            abbreviation=abbreviation,
            category=category,
        )
        self.db.add(uom)
        await self.db.commit()
        await self.db.refresh(uom)
        return uom

    async def list_uoms(self) -> list[UnitOfMeasure]:
        result = await self.db.execute(
            select(UnitOfMeasure).where(
                UnitOfMeasure.organization_id == self.org_id,
                UnitOfMeasure.is_deleted == False,
            )
        )
        return result.scalars().all()
