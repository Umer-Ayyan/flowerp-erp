from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Integer, Boolean, ForeignKey, Date, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date
import uuid
import enum

from app.core.database import TenantModel


class GenderEnum(str, enum.Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class OPDStatusEnum(str, enum.Enum):
    WAITING = "waiting"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class IPDStatusEnum(str, enum.Enum):
    ADMITTED = "admitted"
    DISCHARGED = "discharged"


class LabStatusEnum(str, enum.Enum):
    PENDING = "pending"
    COMPLETED = "completed"


class Patient(TenantModel):
    __tablename__ = "hospital_patients"

    patient_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    age: Mapped[int | None] = mapped_column(Integer)
    gender: Mapped[str | None] = mapped_column(String(10))
    phone: Mapped[str | None] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(Text)
    blood_group: Mapped[str | None] = mapped_column(String(10))
    emergency_contact: Mapped[str | None] = mapped_column(String(255))
    emergency_phone: Mapped[str | None] = mapped_column(String(30))

    opd_visits: Mapped[list["OPDVisit"]] = relationship("OPDVisit", back_populates="patient")
    ipd_admissions: Mapped[list["IPDAdmission"]] = relationship("IPDAdmission", back_populates="patient")
    lab_tests: Mapped[list["LabTest"]] = relationship("LabTest", back_populates="patient")


class OPDVisit(TenantModel):
    __tablename__ = "hospital_opd_visits"

    visit_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False)
    doctor_id: Mapped[str | None] = mapped_column(String(255))
    visit_date: Mapped[datetime | None] = mapped_column()
    chief_complaint: Mapped[str | None] = mapped_column(Text)
    diagnosis: Mapped[str | None] = mapped_column(Text)
    prescription: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    fee_amount: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="waiting")

    patient: Mapped["Patient"] = relationship("Patient", back_populates="opd_visits")
    lab_tests: Mapped[list["LabTest"]] = relationship("LabTest", back_populates="visit")


class IPDAdmission(TenantModel):
    __tablename__ = "hospital_ipd_admissions"

    admission_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False)
    doctor_id: Mapped[str | None] = mapped_column(String(255))
    ward: Mapped[str | None] = mapped_column(String(100))
    bed_number: Mapped[str | None] = mapped_column(String(20))
    admission_date: Mapped[datetime | None] = mapped_column()
    discharge_date: Mapped[datetime | None] = mapped_column()
    diagnosis: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    daily_rate: Mapped[float] = mapped_column(Float, default=0.0)
    total_charges: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="admitted")

    patient: Mapped["Patient"] = relationship("Patient", back_populates="ipd_admissions")


class LabTest(TenantModel):
    __tablename__ = "hospital_lab_tests"

    test_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False)
    visit_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_opd_visits.id"))
    test_name: Mapped[str] = mapped_column(String(255), nullable=False)
    test_date: Mapped[datetime | None] = mapped_column()
    result: Mapped[str | None] = mapped_column(Text)
    normal_range: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    fee: Mapped[float] = mapped_column(Float, default=0.0)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="lab_tests")
    visit: Mapped["OPDVisit | None"] = relationship("OPDVisit", back_populates="lab_tests")
