import asyncio
from logging.config import fileConfig
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config
from alembic import context

from app.core.config import settings
from app.core.database import Base

# Import all models so Alembic can detect them
from app.modules.auth.models.organization import Organization, OrganizationSettings
from app.modules.auth.models.user import User, Role, RolePermission, UserRole, UserSession
from app.modules.inventory.models.product import Product, ProductCategory, ProductVariant, UnitOfMeasure, BarcodeMapping
from app.modules.inventory.models.warehouse import Warehouse, WarehouseZone, WarehouseLocation
from app.modules.inventory.models.stock import StockLevel, StockMovement, StockAdjustment, StockAdjustmentItem, StockTransfer, StockTransferItem
from app.modules.sales.models.customer import Customer, CustomerGroup, CustomerAddress
from app.modules.sales.models.order import SalesOrder, SalesOrderItem
from app.modules.sales.models.pricelist import PriceList, PriceListItem
from app.modules.purchasing.models.vendor import Vendor, VendorAddress
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem
from app.modules.purchasing.models.grn import GoodsReceipt, GoodsReceiptItem
from app.modules.finance.models.account import Account, JournalEntry, JournalEntryLine
from app.modules.finance.models.payment import Payment
from app.modules.finance.models.expense import ExpenseCategory, Expense
from app.modules.hr.models.employee import Employee, Department, Designation
from app.modules.hr.models.attendance import Attendance, Leave, LeaveType
from app.modules.hr.models.payroll import PayrollRun, Payslip, SalaryComponent
from app.modules.distribution.models.route import Route, RouteStop, DeliveryOrder, DeliveryOrderItem
from app.modules.auth.models.payment_request import PaymentRequest, PaymentRequestStatus
from app.modules.freight.models.freight_invoice import FreightInvoice
from app.modules.freight.models.quotation import Quotation, RateCard
from app.modules.indenting.models.indenting import Principal, IndentOrder, IndentItem
from app.modules.crm.models.crm import CRMCompany, CRMContact, Lead, CRMActivity
from app.modules.services.models.services import ServiceContract, JobCard, JobCardItem
from app.modules.hospital.models.hospital import (
    Patient, OPDVisit, IPDAdmission, LabTest, Doctor, Appointment,
    Ward, Bed, Pharmacy, Prescription, PrescriptionItem, Bill, BillItem,
    Vitals, DoctorPayroll, OTSchedule,
)
from app.modules.school.models.school import (
    Teacher, SchoolClass, Student, FeeCollection, StudentAttendance,
    TeacherPayroll, Subject, TimetablePeriod, Exam, ExamResult,
)
from app.modules.pos.models.pos import (
    POSSession, POSSale, POSSaleItem, POSTable, POSHold,
    POSCustomer, POSCategory, POSDiscount, POSExpense, POSSplitPayment,
)

config = context.config
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL_ASYNC)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url, target_metadata=target_metadata, literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


def run_migrations_online() -> None:
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
