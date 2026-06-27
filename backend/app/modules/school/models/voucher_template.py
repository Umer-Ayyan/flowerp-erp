"""Fee Voucher Template model"""

from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Boolean, JSON
from app.core.database import TenantModel


class FeeVoucherTemplate(TenantModel):
    __tablename__ = "fee_voucher_templates"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    # Base64-encoded image of the blank voucher design
    template_image: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_width: Mapped[int | None] = mapped_column(nullable=True)
    image_height: Mapped[int | None] = mapped_column(nullable=True)
    # JSON: {"student_name": {"x": 0.25, "y": 0.15, "font_size": 12, "bold": false}, ...}
    # x, y are 0-1 fractions of image width/height
    field_mappings: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Labels for the 3 copies
    copy_labels: Mapped[list | None] = mapped_column(
        JSON, nullable=True, default=lambda: ["School Copy", "Bank Copy", "Parent Copy"]
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)
