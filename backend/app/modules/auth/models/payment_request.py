"""Payment request model for manual payment verification flow."""

from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Float, Text, Enum as SAEnum, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
import enum

from app.core.database import BaseModel


class PaymentRequestStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class PaymentRequest(BaseModel):
    __tablename__ = "payment_requests"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=False, index=True
    )
    plan: Mapped[str] = mapped_column(String(50), nullable=False)  # starter / business / enterprise
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(50), nullable=False)  # easypaisa / bank_transfer
    transaction_id: Mapped[str] = mapped_column(String(200), nullable=False)
    screenshot_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[PaymentRequestStatus] = mapped_column(
        SAEnum(PaymentRequestStatus, native_enum=False),
        default=PaymentRequestStatus.PENDING,
        nullable=False,
    )
    reviewed_by: Mapped[str | None] = mapped_column(String(255), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    def __repr__(self):
        return f"<PaymentRequest {self.organization_id} {self.plan} {self.status}>"
