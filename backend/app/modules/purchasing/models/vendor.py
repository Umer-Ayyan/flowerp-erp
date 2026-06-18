from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, Text, Numeric, Enum as SAEnum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel


class VendorStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    BLACKLISTED = "blacklisted"


class Vendor(TenantModel):
    __tablename__ = "vendors"

    code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    status: Mapped[VendorStatus] = mapped_column(SAEnum(VendorStatus, native_enum=False), default=VendorStatus.ACTIVE)
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(20))
    contact_person: Mapped[str | None] = mapped_column(String(200))
    tax_number: Mapped[str | None] = mapped_column(String(50))
    ntn: Mapped[str | None] = mapped_column(String(50))
    strn: Mapped[str | None] = mapped_column(String(50))
    payment_terms_days: Mapped[int] = mapped_column(default=30)
    credit_limit: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    opening_balance: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    notes: Mapped[str | None] = mapped_column(Text)
    bank_name: Mapped[str | None] = mapped_column(String(200))
    bank_account: Mapped[str | None] = mapped_column(String(100))
    bank_iban: Mapped[str | None] = mapped_column(String(50))

    addresses: Mapped[list["VendorAddress"]] = relationship("VendorAddress", back_populates="vendor")
    purchase_orders: Mapped[list["PurchaseOrder"]] = relationship("PurchaseOrder", back_populates="vendor")

    def __repr__(self):
        return f"<Vendor {self.code}: {self.name}>"


class VendorAddress(TenantModel):
    __tablename__ = "vendor_addresses"

    vendor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("vendors.id"), nullable=False)
    label: Mapped[str] = mapped_column(String(100), default="Default")
    address: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str | None] = mapped_column(String(100))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    contact_name: Mapped[str | None] = mapped_column(String(200))
    contact_phone: Mapped[str | None] = mapped_column(String(20))

    vendor: Mapped["Vendor"] = relationship("Vendor", back_populates="addresses")
