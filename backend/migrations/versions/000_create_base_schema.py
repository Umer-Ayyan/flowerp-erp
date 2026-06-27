"""Create base schema — all core SQLAlchemy model tables.

This is the root migration. It creates every table that the explicitly-imported
models in env.py define, using checkfirst=True so the operation is idempotent.

Subsequent migrations (001_initial_billing, 002, 003) add columns and tables on
top of this base; they all use ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT
EXISTS so they are safe to run against a schema already partially populated.

Revision ID: 000_create_base_schema
Revises: (root — no predecessor)
Create Date: 2026-06-27
"""
from alembic import op

revision = "000_create_base_schema"
down_revision = None
branch_labels = None
depends_on = None


def _import_all_models() -> None:
    """Import every model that env.py knows about so Base.metadata is fully populated."""
    # Auth
    from app.modules.auth.models.organization import Organization, OrganizationSettings  # noqa: F401
    from app.modules.auth.models.user import User, Role, RolePermission, UserRole, UserSession  # noqa: F401
    from app.modules.auth.models.payment_request import PaymentRequest  # noqa: F401
    # Inventory
    from app.modules.inventory.models.product import Product, ProductCategory, ProductVariant, UnitOfMeasure, BarcodeMapping  # noqa: F401
    from app.modules.inventory.models.warehouse import Warehouse, WarehouseZone, WarehouseLocation  # noqa: F401
    from app.modules.inventory.models.stock import StockLevel, StockMovement, StockAdjustment, StockAdjustmentItem, StockTransfer, StockTransferItem  # noqa: F401
    # Sales
    from app.modules.sales.models.customer import Customer, CustomerGroup, CustomerAddress  # noqa: F401
    from app.modules.sales.models.order import SalesOrder, SalesOrderItem  # noqa: F401
    from app.modules.sales.models.pricelist import PriceList, PriceListItem  # noqa: F401
    # Purchasing
    from app.modules.purchasing.models.vendor import Vendor, VendorAddress  # noqa: F401
    from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem  # noqa: F401
    from app.modules.purchasing.models.grn import GoodsReceipt, GoodsReceiptItem  # noqa: F401
    # Finance
    from app.modules.finance.models.account import Account, JournalEntry, JournalEntryLine  # noqa: F401
    from app.modules.finance.models.payment import Payment  # noqa: F401
    from app.modules.finance.models.expense import ExpenseCategory, Expense  # noqa: F401
    # HR
    from app.modules.hr.models.employee import Employee, Department, Designation  # noqa: F401
    from app.modules.hr.models.attendance import Attendance, Leave, LeaveType  # noqa: F401
    from app.modules.hr.models.payroll import PayrollRun, Payslip, SalaryComponent  # noqa: F401
    # Distribution
    from app.modules.distribution.models.route import Route, RouteStop, DeliveryOrder, DeliveryOrderItem  # noqa: F401
    # Freight
    from app.modules.freight.models.freight_invoice import FreightInvoice  # noqa: F401
    from app.modules.freight.models.quotation import Quotation, RateCard  # noqa: F401
    # Indenting
    from app.modules.indenting.models.indenting import Principal, IndentOrder, IndentItem  # noqa: F401
    # CRM
    from app.modules.crm.models.crm import CRMCompany, CRMContact, Lead, CRMActivity  # noqa: F401
    # Services
    from app.modules.services.models.services import ServiceContract, JobCard, JobCardItem  # noqa: F401
    # Hospital
    from app.modules.hospital.models.hospital import (  # noqa: F401
        Patient, OPDVisit, IPDAdmission, LabTest, Doctor, Appointment,
        Ward, Bed, Pharmacy, Prescription, PrescriptionItem, Bill, BillItem,
        Vitals, DoctorPayroll, OTSchedule,
    )
    # School
    from app.modules.school.models.school import (  # noqa: F401
        Teacher, SchoolClass, Student, FeeCollection, StudentAttendance,
        TeacherPayroll, Subject, TimetablePeriod, Exam, ExamResult,
    )
    # POS
    from app.modules.pos.models.pos import (  # noqa: F401
        POSSession, POSSale, POSSaleItem, POSTable, POSHold,
        POSCustomer, POSCategory, POSDiscount, POSExpense, POSSplitPayment,
    )
    # Sales invoices (must be explicit — not pulled in by SalesOrder import)
    from app.modules.sales.models.invoice import Invoice, InvoiceItem  # noqa: F401
    # Restaurant
    from app.modules.restaurant.models.restaurant import (  # noqa: F401
        MenuCategory, MenuItem, RestaurantTable, RestaurantOrder, OrderItem,
    )


def upgrade() -> None:
    _import_all_models()
    from app.core.database.base import Base
    conn = op.get_bind()
    Base.metadata.create_all(conn, checkfirst=True)


def downgrade() -> None:
    _import_all_models()
    from app.core.database.base import Base
    conn = op.get_bind()
    Base.metadata.drop_all(conn, checkfirst=True)
