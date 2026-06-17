"""
Creates all database tables directly from SQLAlchemy models.
Run instead of alembic when no migration files exist.
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database.base import engine, Base

# Import all models so metadata is populated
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


async def init():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Safe column additions for existing tables (IF NOT EXISTS — idempotent)
        await conn.execute(
            __import__('sqlalchemy', fromlist=['text']).text(
                "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE"
            )
        )
    await engine.dispose()
    print("All tables created / migrated successfully.")


if __name__ == "__main__":
    asyncio.run(init())
