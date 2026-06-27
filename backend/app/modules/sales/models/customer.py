from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Boolean, Text, Numeric, Enum as SAEnum, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum

from app.core.database import TenantModel


class CustomerType(str, enum.Enum):
    RETAIL = "retail"
    WHOLESALE = "wholesale"
    DISTRIBUTOR = "distributor"
    CORPORATE = "corporate"


class CustomerStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    BLOCKED = "blocked"


class CustomerGroup(TenantModel):
    __tablename__ = "customer_groups"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    discount_percent: Mapped[float] = mapped_column(Numeric(5, 2), default=0)
    credit_limit: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    payment_terms_days: Mapped[int] = mapped_column(default=30)
    pricelist_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    customers: Mapped[list["Customer"]] = relationship("Customer", back_populates="group")


class Customer(TenantModel):
    __tablename__ = "customers"

    code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    type: Mapped[CustomerType] = mapped_column(SAEnum(CustomerType, native_enum=False), default=CustomerType.RETAIL)
    status: Mapped[CustomerStatus] = mapped_column(
        SAEnum(CustomerStatus, native_enum=False), default=CustomerStatus.ACTIVE
    )
    group_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("customer_groups.id"))
    pricelist_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    # Contact
    email: Mapped[str | None] = mapped_column(String(255), index=True)
    phone: Mapped[str | None] = mapped_column(String(20))
    phone2: Mapped[str | None] = mapped_column(String(20))
    contact_person: Mapped[str | None] = mapped_column(String(200))

    # Business
    tax_number: Mapped[str | None] = mapped_column(String(50))
    strn: Mapped[str | None] = mapped_column(String(50))  # Sales Tax Registration Number (Pakistan)
    ntn: Mapped[str | None] = mapped_column(String(50))  # National Tax Number (Pakistan)

    # Credit & Payment
    credit_limit: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    payment_terms_days: Mapped[int] = mapped_column(default=30)
    opening_balance: Mapped[float] = mapped_column(Numeric(14, 2), default=0)

    # Sales territory
    area: Mapped[str | None] = mapped_column(String(100))
    territory: Mapped[str | None] = mapped_column(String(100))
    assigned_salesman_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))

    notes: Mapped[str | None] = mapped_column(Text)
    extra_attributes: Mapped[dict] = mapped_column(JSON, default=dict)

    group: Mapped["CustomerGroup"] = relationship("CustomerGroup", back_populates="customers")
    addresses: Mapped[list["CustomerAddress"]] = relationship("CustomerAddress", back_populates="customer")
    orders: Mapped[list["SalesOrder"]] = relationship("SalesOrder", back_populates="customer")

    def __repr__(self):
        return f"<Customer {self.code}: {self.name}>"


class CustomerAddress(TenantModel):
    __tablename__ = "customer_addresses"

    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False)
    label: Mapped[str] = mapped_column(String(100), default="Default")  # Home, Office, Branch
    address: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str | None] = mapped_column(String(100))
    area: Mapped[str | None] = mapped_column(String(100))
    postal_code: Mapped[str | None] = mapped_column(String(20))
    latitude: Mapped[float | None] = mapped_column()
    longitude: Mapped[float | None] = mapped_column()
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    contact_name: Mapped[str | None] = mapped_column(String(200))
    contact_phone: Mapped[str | None] = mapped_column(String(20))

    customer: Mapped["Customer"] = relationship("Customer", back_populates="addresses")
