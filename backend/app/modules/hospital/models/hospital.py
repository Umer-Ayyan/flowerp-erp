from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, Float, Numeric, Integer, Boolean, ForeignKey, Date, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, date, timezone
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
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    mrn: Mapped[str | None] = mapped_column(String(30))
    allergies: Mapped[str | None] = mapped_column(Text)

    opd_visits: Mapped[list["OPDVisit"]] = relationship("OPDVisit", back_populates="patient")
    ipd_admissions: Mapped[list["IPDAdmission"]] = relationship("IPDAdmission", back_populates="patient")
    lab_tests: Mapped[list["LabTest"]] = relationship("LabTest", back_populates="patient")


class OPDVisit(TenantModel):
    __tablename__ = "hospital_opd_visits"

    visit_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False
    )
    referring_doctor: Mapped[str | None] = mapped_column(String(255))
    doctor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_doctors.id"), nullable=True
    )
    visit_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    chief_complaint: Mapped[str | None] = mapped_column(Text)
    diagnosis: Mapped[str | None] = mapped_column(Text)
    prescription: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    fee_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="waiting")

    patient: Mapped["Patient"] = relationship("Patient", back_populates="opd_visits")
    lab_tests: Mapped[list["LabTest"]] = relationship("LabTest", back_populates="visit")
    doctor: Mapped["Doctor | None"] = relationship("Doctor", foreign_keys=[doctor_id])


class IPDAdmission(TenantModel):
    __tablename__ = "hospital_ipd_admissions"

    admission_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False
    )
    doctor_id: Mapped[str | None] = mapped_column(String(255))
    attending_doctor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_doctors.id"), nullable=True
    )
    ward: Mapped[str | None] = mapped_column(String(100))
    ward_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_wards.id"), nullable=True
    )
    bed_number: Mapped[str | None] = mapped_column(String(20))
    bed_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_beds.id"), nullable=True)
    admission_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    discharge_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    diagnosis: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    daily_rate: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    total_charges: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="admitted")

    patient: Mapped["Patient"] = relationship("Patient", back_populates="ipd_admissions")
    attending_doctor: Mapped["Doctor | None"] = relationship("Doctor", foreign_keys=[attending_doctor_id])


class LabTest(TenantModel):
    __tablename__ = "hospital_lab_tests"

    test_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=False
    )
    visit_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_opd_visits.id"))
    test_name: Mapped[str] = mapped_column(String(255), nullable=False)
    test_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    result: Mapped[str | None] = mapped_column(Text)
    normal_range: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    fee: Mapped[float] = mapped_column(Numeric(14, 2), default=0.0)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="lab_tests")
    visit: Mapped["OPDVisit | None"] = relationship("OPDVisit", back_populates="lab_tests")


class Doctor(TenantModel):
    __tablename__ = "hospital_doctors"

    doctor_number: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    specialization: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(200))
    qualification: Mapped[str | None] = mapped_column(String(300))
    consultation_fee: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    availability: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="active")


class Appointment(TenantModel):
    __tablename__ = "hospital_appointments"

    appointment_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"))
    doctor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_doctors.id"))
    appointment_date: Mapped[date | None] = mapped_column(Date)
    appointment_time: Mapped[str | None] = mapped_column(String(10))
    type: Mapped[str] = mapped_column(String(30), default="opd")
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    notes: Mapped[str | None] = mapped_column(Text)
    fee: Mapped[float] = mapped_column(Numeric(14, 2), default=0)

    patient: Mapped["Patient"] = relationship("Patient", foreign_keys=[patient_id])
    doctor: Mapped["Doctor"] = relationship("Doctor", foreign_keys=[doctor_id])


class Ward(TenantModel):
    __tablename__ = "hospital_wards"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    ward_type: Mapped[str | None] = mapped_column(String(50))
    total_beds: Mapped[int] = mapped_column(Integer, default=0)
    daily_rate: Mapped[float] = mapped_column(Numeric(14, 2), default=0)

    beds: Mapped[list["Bed"]] = relationship("Bed", back_populates="ward")


class Bed(TenantModel):
    __tablename__ = "hospital_beds"

    bed_number: Mapped[str] = mapped_column(String(20), nullable=False)
    ward_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_wards.id"))
    status: Mapped[str] = mapped_column(String(20), default="available")
    patient_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_patients.id"), nullable=True
    )

    ward: Mapped["Ward"] = relationship("Ward", back_populates="beds")
    patient: Mapped["Patient | None"] = relationship("Patient", foreign_keys=[patient_id])


class Pharmacy(TenantModel):
    __tablename__ = "hospital_pharmacy"

    medicine_name: Mapped[str] = mapped_column(String(255), nullable=False)
    generic_name: Mapped[str | None] = mapped_column(String(255))
    category: Mapped[str | None] = mapped_column(String(100))
    unit: Mapped[str | None] = mapped_column(String(30))
    stock_qty: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    reorder_level: Mapped[float] = mapped_column(Numeric(14, 4), default=10)
    unit_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    expiry_date: Mapped[date | None] = mapped_column(Date)
    batch_number: Mapped[str | None] = mapped_column(String(50))
    manufacturer: Mapped[str | None] = mapped_column(String(200))


class Prescription(TenantModel):
    __tablename__ = "hospital_prescriptions"

    prescription_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"))
    doctor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_doctors.id"), nullable=True
    )
    visit_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_opd_visits.id"), nullable=True
    )
    prescribed_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="active")

    patient: Mapped["Patient"] = relationship("Patient", foreign_keys=[patient_id])
    doctor: Mapped["Doctor | None"] = relationship("Doctor", foreign_keys=[doctor_id])
    items: Mapped[list["PrescriptionItem"]] = relationship("PrescriptionItem", back_populates="prescription")


class PrescriptionItem(TenantModel):
    __tablename__ = "hospital_prescription_items"

    prescription_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_prescriptions.id"))
    medicine_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_pharmacy.id"), nullable=True
    )
    medicine_name: Mapped[str] = mapped_column(String(255), nullable=False)
    dosage: Mapped[str | None] = mapped_column(String(100))
    duration: Mapped[str | None] = mapped_column(String(50))
    qty_dispensed: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    dispensed: Mapped[bool] = mapped_column(Boolean, default=False)

    prescription: Mapped["Prescription"] = relationship("Prescription", back_populates="items")
    medicine: Mapped["Pharmacy | None"] = relationship("Pharmacy", foreign_keys=[medicine_id])


class Bill(TenantModel):
    __tablename__ = "hospital_bills"

    bill_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"))
    admission_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_ipd_admissions.id"), nullable=True
    )
    bill_date: Mapped[date | None] = mapped_column(Date)
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    tax: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    total: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    paid_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    balance: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    payment_method: Mapped[str] = mapped_column(String(30), default="cash")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    notes: Mapped[str | None] = mapped_column(Text)

    patient: Mapped["Patient"] = relationship("Patient", foreign_keys=[patient_id])
    admission: Mapped["IPDAdmission | None"] = relationship("IPDAdmission", foreign_keys=[admission_id])
    items: Mapped[list["BillItem"]] = relationship("BillItem", back_populates="bill")


class BillItem(TenantModel):
    __tablename__ = "hospital_bill_items"

    bill_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_bills.id"))
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    category: Mapped[str | None] = mapped_column(String(50))
    qty: Mapped[float] = mapped_column(Numeric(14, 4), default=1)
    unit_price: Mapped[float] = mapped_column(Numeric(14, 4), default=0)
    total: Mapped[float] = mapped_column(Numeric(14, 2), default=0)

    bill: Mapped["Bill"] = relationship("Bill", back_populates="items")


class Vitals(TenantModel):
    __tablename__ = "hospital_vitals"

    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"))
    admission_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("hospital_ipd_admissions.id"), nullable=True
    )
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    blood_pressure: Mapped[str | None] = mapped_column(String(20))
    pulse: Mapped[int | None] = mapped_column(Integer)
    temperature: Mapped[float | None] = mapped_column(Float)
    oxygen_saturation: Mapped[float | None] = mapped_column(Float)
    weight: Mapped[float | None] = mapped_column(Float)
    height: Mapped[float | None] = mapped_column(Float)
    notes: Mapped[str | None] = mapped_column(Text)

    patient: Mapped["Patient"] = relationship("Patient", foreign_keys=[patient_id])


class DoctorPayroll(TenantModel):
    __tablename__ = "hospital_doctor_payroll"

    doctor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_doctors.id"))
    month: Mapped[str] = mapped_column(String(20), nullable=False)
    consultations_count: Mapped[int] = mapped_column(Integer, default=0)
    consultation_revenue: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    fixed_salary: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    total_amount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    payment_date: Mapped[date | None] = mapped_column(Date)

    doctor: Mapped["Doctor"] = relationship("Doctor", foreign_keys=[doctor_id])


class OTSchedule(TenantModel):
    __tablename__ = "hospital_ot_schedule"

    ot_number: Mapped[str] = mapped_column(String(20), nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_patients.id"))
    doctor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("hospital_doctors.id"))
    procedure_name: Mapped[str] = mapped_column(String(300), nullable=False)
    scheduled_date: Mapped[date | None] = mapped_column(Date)
    scheduled_time: Mapped[str | None] = mapped_column(String(10))
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    anesthesia_type: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    pre_op_notes: Mapped[str | None] = mapped_column(Text)
    post_op_notes: Mapped[str | None] = mapped_column(Text)

    patient: Mapped["Patient"] = relationship("Patient", foreign_keys=[patient_id])
    doctor: Mapped["Doctor"] = relationship("Doctor", foreign_keys=[doctor_id])
