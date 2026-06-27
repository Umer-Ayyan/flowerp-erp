from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Numeric, Enum as SAEnum, ForeignKey, Date, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from datetime import date
import uuid
import enum

from app.core.database import TenantModel


class PaymentType(str, enum.Enum):
    CUSTOMER_RECEIPT = "customer_receipt"  # Money received from customer
    VENDOR_PAYMENT = "vendor_payment"  # Money paid to vendor
    REFUND = "refund"
    ADVANCE = "advance"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    BANK_TRANSFER = "bank_transfer"
    CHEQUE = "cheque"
    ONLINE = "online"
    POS = "pos"
    CREDIT = "credit"


class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    BOUNCED = "bounced"  # Cheque bounce
    CANCELLED = "cancelled"


class Payment(TenantModel):
    __tablename__ = "payments"
    __table_args__ = (UniqueConstraint("organization_id", "number", name="uq_payments_org_number"),)

    number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    payment_type: Mapped[PaymentType] = mapped_column(SAEnum(PaymentType, native_enum=False), nullable=False)
    payment_method: Mapped[PaymentMethod] = mapped_column(SAEnum(PaymentMethod, native_enum=False), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(PaymentStatus, native_enum=False), default=PaymentStatus.PENDING
    )

    payment_date: Mapped[date] = mapped_column(Date, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="PKR")

    partner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    partner_type: Mapped[str] = mapped_column(String(20), nullable=False)  # "customer" or "vendor"

    invoice_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("invoices.id"))
    account_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=False)

    # Cheque details
    cheque_number: Mapped[str | None] = mapped_column(String(50))
    bank_name: Mapped[str | None] = mapped_column(String(200))
    cheque_date: Mapped[date | None] = mapped_column(Date)

    reference: Mapped[str | None] = mapped_column(String(200))
    notes: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    invoice: Mapped["Invoice"] = relationship("Invoice", back_populates="payments")
    account: Mapped["Account"] = relationship("Account")

    def __repr__(self):
        return f"<Payment {self.number}: {self.amount}>"


from app.modules.sales.models.invoice import Invoice
