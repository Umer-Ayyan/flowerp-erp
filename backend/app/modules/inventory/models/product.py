from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, Text, Numeric, Enum as SAEnum, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel


class ProductStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    DISCONTINUED = "discontinued"


class ProductType(str, enum.Enum):
    STORABLE = "storable"  # Tracked in inventory
    CONSUMABLE = "consumable"  # Used internally
    SERVICE = "service"  # No stock tracking


class UnitOfMeasure(TenantModel):
    __tablename__ = "units_of_measure"

    name: Mapped[str] = mapped_column(String(50), nullable=False)
    abbreviation: Mapped[str] = mapped_column(String(20), nullable=False)
    category: Mapped[str] = mapped_column(String(50))  # weight, volume, piece, length

    products: Mapped[list["Product"]] = relationship("Product", back_populates="uom")


class ProductCategory(TenantModel):
    __tablename__ = "product_categories"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("product_categories.id"), nullable=True
    )
    description: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(500))

    parent: Mapped["ProductCategory | None"] = relationship("ProductCategory", remote_side="ProductCategory.id")
    children: Mapped[list["ProductCategory"]] = relationship("ProductCategory", overlaps="parent")
    products: Mapped[list["Product"]] = relationship("Product", back_populates="category")


class Product(TenantModel):
    __tablename__ = "products"

    sku: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    name_ar: Mapped[str | None] = mapped_column(String(300))  # Arabic/Urdu name
    description: Mapped[str | None] = mapped_column(Text)
    category_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("product_categories.id"))
    uom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("units_of_measure.id"), nullable=False)
    type: Mapped[ProductType] = mapped_column(SAEnum(ProductType, native_enum=False), default=ProductType.STORABLE)
    status: Mapped[ProductStatus] = mapped_column(
        SAEnum(ProductStatus, native_enum=False), default=ProductStatus.ACTIVE
    )

    # Pricing
    cost_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    sale_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    min_sale_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)  # Floor price
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=0)
    is_taxable: Mapped[bool] = mapped_column(Boolean, default=True)

    # Stock control
    track_stock: Mapped[bool] = mapped_column(Boolean, default=True)
    reorder_point: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    reorder_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    min_stock_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0)

    # Physical
    weight: Mapped[float | None] = mapped_column(Numeric(10, 4))
    weight_unit: Mapped[str] = mapped_column(String(10), default="kg")
    barcode: Mapped[str | None] = mapped_column(String(100), index=True)
    image_url: Mapped[str | None] = mapped_column(String(500))
    images: Mapped[list] = mapped_column(JSON, default=list)

    # Metadata
    brand: Mapped[str | None] = mapped_column(String(100))
    tags: Mapped[list] = mapped_column(JSON, default=list)
    extra_attributes: Mapped[dict] = mapped_column(JSON, default=dict)

    has_variants: Mapped[bool] = mapped_column(Boolean, default=False)

    category: Mapped["ProductCategory"] = relationship("ProductCategory", back_populates="products")
    uom: Mapped["UnitOfMeasure"] = relationship("UnitOfMeasure", back_populates="products")
    variants: Mapped[list["ProductVariant"]] = relationship("ProductVariant", back_populates="product")
    barcodes: Mapped[list["BarcodeMapping"]] = relationship("BarcodeMapping", back_populates="product")
    stock_levels: Mapped[list["StockLevel"]] = relationship("StockLevel", back_populates="product")

    def __repr__(self):
        return f"<Product {self.sku}: {self.name}>"


class ProductVariant(TenantModel):
    __tablename__ = "product_variants"

    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    sku: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(100), index=True)
    cost_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    sale_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    attributes: Mapped[dict] = mapped_column(JSON, default=dict)  # {"size": "L", "color": "Red"}
    image_url: Mapped[str | None] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    product: Mapped["Product"] = relationship("Product", back_populates="variants")


class BarcodeMapping(TenantModel):
    __tablename__ = "barcode_mappings"

    product_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    barcode: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    uom_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("units_of_measure.id"))
    conversion_factor: Mapped[float] = mapped_column(Numeric(10, 4), default=1)
    description: Mapped[str | None] = mapped_column(String(200))

    product: Mapped["Product"] = relationship("Product", back_populates="barcodes")
