from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Text, Float, Boolean, ForeignKey, Date, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid

from app.core.database import TenantModel


class BatchLot(TenantModel):
    __tablename__ = "pharma_batch_lots"

    batch_number: Mapped[str] = mapped_column(String(100), nullable=False)
    product_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)  # tablet, syrup, injection, capsule, cream
    quantity: Mapped[float] = mapped_column(Float, default=0.0)
    remaining_quantity: Mapped[float] = mapped_column(Float, default=0.0)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)  # strips, bottles, vials, tubes
    manufacture_date: Mapped[date] = mapped_column(Date, nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    purchase_price: Mapped[float] = mapped_column(Float, default=0.0)
    sale_price: Mapped[float] = mapped_column(Float, default=0.0)
    location: Mapped[str | None] = mapped_column(String(255))
    temperature_requirement: Mapped[str | None] = mapped_column(String(100))  # room temp, refrigerated, frozen
    status: Mapped[str] = mapped_column(String(30), default="active")  # active, recalled, expired, depleted


class ExpiryAlert(TenantModel):
    __tablename__ = "pharma_expiry_alerts"

    batch_lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    alert_type: Mapped[str] = mapped_column(String(30), nullable=False)  # 90_days, 60_days, 30_days, expired
    alert_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    acknowledged_by: Mapped[str | None] = mapped_column(String(255))
    notes: Mapped[str | None] = mapped_column(Text)


class DrugFormula(TenantModel):
    __tablename__ = "pharma_drug_formulas"

    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    generic_name: Mapped[str] = mapped_column(String(255), nullable=False)
    drap_registration: Mapped[str | None] = mapped_column(String(100))  # Drug Regulatory Authority Pakistan
    strength: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. 500mg, 250mg/5ml
    form: Mapped[str] = mapped_column(String(50), nullable=False)  # tablet, syrup, injection
    composition: Mapped[str] = mapped_column(Text, nullable=False)  # active ingredients
    storage_conditions: Mapped[str | None] = mapped_column(Text)
    manufacturer: Mapped[str | None] = mapped_column(String(255))
    is_controlled: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text)


class QualityCheck(TenantModel):
    __tablename__ = "pharma_quality_checks"

    batch_lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    check_date: Mapped[date] = mapped_column(Date, nullable=False)
    checked_by: Mapped[str] = mapped_column(String(255), nullable=False)
    parameters: Mapped[str] = mapped_column(Text, nullable=False)  # JSON: pH, dissolution, hardness, etc.
    result: Mapped[str] = mapped_column(String(30), nullable=False)  # pass, fail, conditional
    remarks: Mapped[str | None] = mapped_column(Text)
    action_taken: Mapped[str | None] = mapped_column(Text)
    batch_number: Mapped[str | None] = mapped_column(String(100))
    product_name: Mapped[str | None] = mapped_column(String(255))


class RecallRecord(TenantModel):
    __tablename__ = "pharma_recalls"

    batch_lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(100), nullable=False)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    recall_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    quantity_recalled: Mapped[float] = mapped_column(Float, default=0.0)
    quantity_returned: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(30), default="initiated")  # initiated, in_progress, completed
    initiated_by: Mapped[str] = mapped_column(String(255), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)


class ColdChainLog(TenantModel):
    __tablename__ = "pharma_cold_chain_logs"

    batch_lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    temperature_celsius: Mapped[float] = mapped_column(Float, nullable=False)
    humidity_percent: Mapped[float | None] = mapped_column(Float)
    location: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="normal")  # normal, warning, critical
    notes: Mapped[str | None] = mapped_column(Text)
    batch_number: Mapped[str | None] = mapped_column(String(100))
    product_name: Mapped[str | None] = mapped_column(String(255))
