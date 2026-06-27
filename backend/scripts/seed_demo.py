"""
FlowERP — Demo & QA Seed Script
================================
Creates:
  1. Demo Organization  — "FlowERP Demo Company" (slug: flowerp-demo)
  2. QA Alpha           — qa-alpha-corp  (for Playwright / regression)
  3. QA Beta            — qa-beta-corp   (for Playwright / regression)

Demo org is populated with realistic General Trading / Distribution data:
  - 100 customers, 40 vendors, 250 products, 150 invoices, 80 POs,
    20 employees, HR attendance, CRM leads, expense records, journal entries,
    stock levels, 2 warehouses.

IDEMPOTENT — safe to run multiple times. Existing orgs are skipped.

Usage (from backend/ dir):
  python scripts/seed_demo.py

Env vars required:
  DATABASE_URL_ASYNC   (or DATABASE_URL if sync URL provided)
"""

import asyncio
import os
import sys
import uuid
import random
import logging
from datetime import date, timedelta, datetime, timezone, time
from decimal import Decimal

logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)-8s  %(message)s")
log = logging.getLogger("seed")

# ── path setup so imports resolve from backend/ ──────────────────────────────
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select, text

from app.core.security import get_password_hash
from app.modules.auth.models.organization import (
    Organization, OrganizationSettings,
    SubscriptionPlan, OrganizationStatus,
)
from app.modules.auth.models.user import User, UserStatus

from app.modules.sales.models.customer import Customer, CustomerType, CustomerStatus, CustomerGroup
from app.modules.sales.models.invoice import Invoice, InvoiceItem, InvoiceStatus
from app.modules.finance.models.account import (
    Account, AccountType, AccountSubType,
    JournalEntry, JournalEntryLine, JournalEntryStatus,
)
from app.modules.finance.models.payment import Payment, PaymentType, PaymentMethod, PaymentStatus
from app.modules.finance.models.expense import Expense, ExpenseCategory, ExpenseStatus
from app.modules.inventory.models.product import Product, ProductCategory, ProductType, ProductStatus, UnitOfMeasure
from app.modules.inventory.models.warehouse import Warehouse, WarehouseType
from app.modules.inventory.models.stock import StockLevel, StockMovement, MovementType
from app.modules.purchasing.models.vendor import Vendor, VendorStatus
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem, POStatus
from app.modules.hr.models.employee import Employee, Department, Designation, EmployeeStatus, EmploymentType
from app.modules.hr.models.attendance import Attendance, AttendanceStatus, LeaveType
from app.modules.crm.models.crm import CRMCompany, CRMContact, Lead, CRMActivity, LeadStatus, LeadSource, ActivityType, ActivityStatus, ContactType

# ── helpers ───────────────────────────────────────────────────────────────────
rng = random.Random(42)   # deterministic seed

def uid() -> uuid.UUID:
    return uuid.uuid4()

def days_ago(n: int) -> date:
    return date.today() - timedelta(days=n)

def rand_date(start_days_ago: int, end_days_ago: int = 0) -> date:
    n = rng.randint(end_days_ago, start_days_ago)
    return days_ago(n)

def rand_phone() -> str:
    prefix = rng.choice(["0300", "0301", "0302", "0303", "0311", "0312", "0313", "0321", "0333", "0345"])
    return f"{prefix}{rng.randint(1000000, 9999999)}"

def rand_amount(lo: float, hi: float) -> float:
    return round(rng.uniform(lo, hi), 2)

# ── Pakistani business data ───────────────────────────────────────────────────
CITIES = ["Karachi", "Lahore", "Faisalabad", "Rawalpindi", "Islamabad",
          "Multan", "Hyderabad", "Peshawar", "Quetta", "Sialkot",
          "Gujranwala", "Bahawalpur", "Sargodha", "Sukkur", "Larkana"]

AREAS = ["SITE", "Korangi", "Defence", "Gulshan", "North Karachi",
         "Johar Town", "DHA", "Gulberg", "Model Town", "Cantt",
         "Blue Area", "F-10", "G-11", "I-8", "Saddar"]

FIRST_NAMES = [
    "Muhammad", "Ahmed", "Ali", "Hassan", "Usman", "Bilal", "Omar", "Hamza",
    "Khalid", "Tariq", "Imran", "Asad", "Zubair", "Fahad", "Saad",
    "Fatima", "Ayesha", "Zainab", "Sana", "Nadia", "Hina", "Rabia",
    "Amna", "Sara", "Maria", "Mehwish", "Iqra", "Bushra", "Sadia", "Farah",
]

LAST_NAMES = [
    "Khan", "Ahmed", "Ali", "Sheikh", "Malik", "Siddiqui", "Qureshi",
    "Ansari", "Chaudhry", "Mirza", "Hussain", "Akhtar", "Rizvi", "Butt",
    "Baig", "Abbasi", "Hashmi", "Zaidi", "Raza", "Javed",
]

COMPANY_SUFFIXES = [
    "Trading Co.", "Enterprises", "Pvt. Ltd.", "Brothers", "& Sons",
    "International", "Corporation", "Industries", "Traders", "Distributors",
    "Suppliers", "Associates", "Group", "Company", "Merchant",
]

COMPANY_NAMES_BASE = [
    "Al-Fatah", "Crescent", "Star", "Golden", "National", "Pakistan",
    "Karachi", "Lahore", "City", "Metro", "Elite", "Premium", "Royal",
    "Empire", "Delta", "Alpha", "Sunrise", "United", "Standard", "Apex",
    "Pioneer", "Horizon", "Vertex", "Summit", "Falcon", "Eagle", "Lion",
    "Sigma", "Global", "Trans", "Fast", "Express", "Reliable", "Supreme",
    "Grand", "First", "Prime", "Quality", "Modern", "Classic",
]

def gen_company_name(i: int) -> str:
    base = COMPANY_NAMES_BASE[i % len(COMPANY_NAMES_BASE)]
    suffix = COMPANY_SUFFIXES[i % len(COMPANY_SUFFIXES)]
    return f"{base} {suffix}"

def gen_person_name() -> tuple[str, str]:
    return rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)

# ── Product catalogue ─────────────────────────────────────────────────────────
PRODUCT_CATALOGUE = [
    # Electronics
    ("Electronics", [
        ("USB-C Cable 1m", 350, 550, 17), ("USB-C Cable 2m", 450, 699, 17),
        ("HDMI Cable 1.5m", 600, 950, 17), ("Bluetooth Earbuds", 2500, 3999, 17),
        ("Power Bank 10000mAh", 3500, 5500, 17), ("Phone Stand Desk", 450, 750, 17),
        ("Screen Protector Universal", 200, 350, 17), ("Wireless Charger Pad", 1800, 2999, 17),
        ("USB Hub 4-Port", 800, 1299, 17), ("Laptop Cooling Pad", 1500, 2499, 17),
        ("Keyboard Wireless", 2200, 3500, 17), ("Mouse Wireless", 1200, 1999, 17),
        ("Webcam HD 1080p", 3500, 5500, 17), ("Microphone Desktop", 2800, 4500, 17),
        ("Speaker Bluetooth Mini", 2000, 3200, 17), ("Smart Watch Budget", 5500, 8999, 17),
        ("LED Desk Lamp", 1200, 1999, 17), ("Extension Board 4-Port", 600, 999, 17),
        ("Data Cable Micro USB", 180, 299, 17), ("Headphones Wired", 1500, 2399, 17),
    ]),
    # Stationery & Office
    ("Stationery & Office", [
        ("A4 Paper Ream 500 Sheets", 850, 1200, 0), ("Ball Point Pens Box 10", 120, 199, 0),
        ("Marker Permanent Set 6", 350, 549, 0), ("Highlighter Set 4 Colors", 280, 449, 0),
        ("Stapler Standard", 400, 650, 0), ("Staples Box 1000", 80, 130, 0),
        ("Scissors Office 8 inch", 220, 350, 0), ("Tape Transparent 3pk", 150, 249, 0),
        ("Notebook A5 200pg", 180, 299, 0), ("Register Hard Cover", 350, 550, 0),
        ("File Folder Plastic", 60, 99, 0), ("Box File A4", 250, 399, 0),
        ("Calculator Desktop 12-Digit", 800, 1299, 0), ("Ruler 30cm", 40, 69, 0),
        ("Eraser Pack 10", 90, 149, 0), ("Pencils HB Box 12", 120, 199, 0),
        ("Sticky Notes 100pk", 150, 249, 0), ("Paper Clips Box 100", 50, 89, 0),
        ("Correction Fluid Bottle", 80, 130, 0), ("Binder Clips Large Box 12", 120, 199, 0),
    ]),
    # Packaging
    ("Packaging", [
        ("Carton Box 12x10x8 inch", 120, 195, 0), ("Carton Box 18x14x12 inch", 180, 290, 0),
        ("Bubble Wrap Roll 50m", 1200, 1900, 0), ("Tape Brown Packing 2inch", 80, 130, 0),
        ("Polythene Bags 12x16 100pk", 350, 550, 0), ("Stretch Film Roll", 900, 1450, 0),
        ("Foam Sheet 6mm 4x8ft", 250, 399, 0), ("Kraft Paper Roll 60gsm", 600, 950, 0),
        ("Zip Lock Bags A4 50pk", 280, 450, 0), ("Labels White 100pk", 120, 199, 0),
    ]),
    # Cleaning & Hygiene
    ("Cleaning & Hygiene", [
        ("Dishwashing Liquid 1L", 180, 285, 0), ("Hand Wash Liquid 500ml", 220, 350, 0),
        ("Floor Cleaner 1L", 250, 399, 0), ("Glass Cleaner 500ml", 180, 289, 0),
        ("Toilet Cleaner 750ml", 150, 240, 0), ("Disinfectant Spray 500ml", 380, 599, 0),
        ("Tissue Box 200 Sheets", 220, 350, 0), ("Garbage Bags 30gal 20pk", 250, 399, 0),
        ("Mop Head Replacement", 450, 720, 0), ("Broom Soft Bristle", 350, 550, 0),
    ]),
    # Hardware & Tools
    ("Hardware & Tools", [
        ("Screwdriver Set 6-Piece", 650, 1050, 0), ("Pliers Combination 8inch", 450, 720, 0),
        ("Measuring Tape 5m", 280, 449, 0), ("Hammer Claw 16oz", 550, 880, 0),
        ("Wrench Adjustable 10inch", 700, 1120, 0), ("Drill Bits Set HSS 10pc", 800, 1280, 0),
        ("Level Spirit 24inch", 600, 960, 0), ("Cable Tie 100pk 6inch", 150, 240, 0),
        ("Duct Tape Silver 50m", 350, 560, 0), ("Glue Gun Standard", 500, 800, 0),
        ("Sandpaper Assorted 10pc", 200, 320, 0), ("Paint Brush Set 5pc", 280, 449, 0),
        ("Safety Gloves Latex L", 120, 192, 0), ("Safety Glasses Clear", 250, 399, 0),
        ("Work Gloves Leather", 350, 560, 0),
    ]),
    # Food & Beverage
    ("Food & Beverage", [
        ("Mineral Water 1.5L 12pk", 450, 720, 0), ("Green Tea 100 Bags", 380, 599, 0),
        ("Instant Coffee 200g", 680, 1080, 0), ("Sugar 1kg", 160, 255, 0),
        ("Salt Iodized 800g", 80, 130, 0), ("Cooking Oil 5L", 2200, 3499, 0),
        ("Rice Basmati 5kg", 950, 1520, 0), ("Flour Wheat 5kg", 500, 799, 0),
        ("Biscuits Assorted 500g", 280, 449, 0), ("Snacks Chips 150g Box 24", 1800, 2880, 0),
    ]),
    # Personal Care
    ("Personal Care", [
        ("Shampoo Anti-Dandruff 400ml", 380, 599, 17), ("Conditioner 350ml", 320, 510, 17),
        ("Face Wash 100ml", 280, 449, 17), ("Moisturizer SPF30 100ml", 550, 880, 17),
        ("Sunscreen SPF50 100ml", 650, 1040, 17), ("Toothpaste 120g", 180, 289, 17),
        ("Toothbrush Medium 3pk", 220, 350, 17), ("Deodorant Roll-On 50ml", 350, 560, 17),
        ("Soap Bar Pack 6", 250, 399, 17), ("Lip Balm 4g", 120, 192, 17),
    ]),
    # Sports & Fitness
    ("Sports & Fitness", [
        ("Water Bottle Stainless 1L", 750, 1200, 17), ("Sports Bag Large", 1800, 2880, 17),
        ("Resistance Bands Set 5", 950, 1520, 17), ("Jump Rope Steel", 350, 560, 17),
        ("Yoga Mat 6mm", 1200, 1920, 17), ("Gym Gloves Medium", 650, 1040, 17),
        ("Protein Shaker 700ml", 550, 880, 17), ("Knee Support Pair", 750, 1200, 17),
        ("Sports Socks 3pk", 380, 608, 17), ("Foam Roller 33cm", 850, 1360, 17),
    ]),
    # Automotive
    ("Automotive Accessories", [
        ("Car Air Freshener", 250, 400, 17), ("Windshield Sunshade", 650, 1040, 17),
        ("Steering Wheel Cover", 800, 1280, 17), ("Car Charger Dual USB", 450, 720, 17),
        ("Dashboard Phone Mount", 550, 880, 17), ("Jump Cables 4m", 1500, 2400, 17),
        ("Tyre Inflator Mini 12V", 2500, 4000, 17), ("Car Wash Shampoo 1L", 450, 720, 17),
        ("Microfiber Cloth 5pk", 350, 560, 17), ("Parking Sensor Kit", 2800, 4480, 17),
    ]),
    # Gifts & Novelty
    ("Gifts & Novelty", [
        ("Photo Frame 5x7 inch", 350, 560, 17), ("Ceramic Mug Premium", 450, 720, 17),
        ("Gift Wrap Paper 10m Roll", 180, 288, 0), ("Ribbon Assorted 5m", 80, 128, 0),
        ("Gift Box Medium", 120, 192, 0), ("Scented Candle Set 3", 850, 1360, 17),
        ("Desk Organizer Bamboo", 1200, 1920, 17), ("Keychain Metal Custom", 150, 240, 17),
        ("Notepad Personalized 100pg", 280, 448, 0), ("Pen Set Gift Box 3", 950, 1520, 17),
    ]),
    # Safety & Security
    ("Safety & Security", [
        ("First Aid Kit Standard", 1200, 1920, 17), ("Fire Extinguisher 1kg", 3500, 5600, 17),
        ("Smoke Detector", 2200, 3520, 17), ("Padlock Heavy Duty 60mm", 550, 880, 17),
        ("CCTV Camera Indoor", 4500, 7200, 17), ("Safe Box Mini", 8500, 13600, 17),
        ("Door Stop Security", 280, 448, 17), ("Motion Sensor Light", 1800, 2880, 17),
        ("Reflective Vest", 350, 560, 17), ("Hard Hat Construction", 850, 1360, 17),
    ]),
    # Networking & IT
    ("Networking & IT", [
        ("Ethernet Cable Cat6 5m", 250, 400, 17), ("Ethernet Cable Cat6 10m", 400, 640, 17),
        ("RJ45 Connectors 100pk", 350, 560, 17), ("Network Switch 8-Port", 3500, 5600, 17),
        ("Wi-Fi Range Extender", 3200, 5120, 17), ("Patch Panel 24-Port", 5500, 8800, 17),
        ("Cable Crimping Tool", 1200, 1920, 17), ("Keystone Jack Cat6 10pk", 800, 1280, 17),
        ("Wall Mount Rack 9U", 8500, 13600, 17), ("UPS 650VA", 12000, 19200, 17),
    ]),
    # Textile & Fabric (extra)
    ("Fabric & Textile", [
        ("Cotton Fabric Plain 1m", 280, 450, 0), ("Polyester Fabric 1m", 180, 290, 0),
        ("Denim Fabric 1m", 450, 720, 0), ("Linen Fabric 1m", 550, 880, 0),
        ("Thread Spool Polyester", 80, 128, 0),
    ]),
]

VENDOR_CATEGORIES = [
    "Electronics Supplier", "FMCG Distributor", "Packaging Materials",
    "Office Supplies", "Hardware", "Textile", "Food Wholesale",
    "IT Equipment", "Safety Equipment", "Automotive Parts",
]

DEPARTMENTS_DATA = [
    ("Sales & Marketing",    "SM",  ["Sales Executive", "Business Development Officer", "Marketing Coordinator"]),
    ("Finance & Accounts",   "FIN", ["Accountant", "Finance Officer", "Cashier"]),
    ("Warehouse & Logistics","WH",  ["Warehouse Supervisor", "Storekeeper", "Delivery Driver"]),
    ("HR & Administration",  "HR",  ["HR Officer", "Admin Executive", "Receptionist"]),
    ("IT & Systems",         "IT",  ["IT Support", "System Administrator"]),
    ("Procurement",          "PRC", ["Purchase Officer", "Procurement Executive"]),
    ("Management",           "MGT", ["General Manager", "Director Operations"]),
]

EXPENSE_CATEGORIES_DATA = [
    ("Utilities", ["Electricity Bill", "Water Bill", "Internet Bill", "Phone Bill"]),
    ("Rent & Facilities", ["Office Rent", "Warehouse Rent", "Parking"]),
    ("Transport & Fuel", ["Fuel Expense", "Vehicle Maintenance", "Driver Allowance", "Toll Charges"]),
    ("Office Supplies", ["Stationery", "Printing", "Photocopy"]),
    ("Marketing", ["Social Media Ads", "Printing Banners", "Exhibition Fees"]),
    ("Miscellaneous", ["Bank Charges", "Courier Charges", "Hospitality", "Miscellaneous"]),
]

CRM_COMPANIES_DATA = [
    ("Zafar Brothers Distributors", "Distribution", "Karachi"),
    ("Pak Consumer Goods Ltd", "FMCG", "Lahore"),
    ("AJ International Traders", "Trading", "Faisalabad"),
    ("Metro Retail Outlets", "Retail", "Islamabad"),
    ("Precision Industries Pvt", "Manufacturing", "Sialkot"),
    ("Eastern Supplies Co", "Wholesale", "Multan"),
    ("Northern Holdings", "Conglomerate", "Rawalpindi"),
    ("Southern Merchandise", "Distribution", "Hyderabad"),
    ("Capital Trade Link", "Trading", "Islamabad"),
    ("Progressive Business Group", "Diversified", "Karachi"),
    ("Bin Yousuf Enterprises", "Trading", "Lahore"),
    ("Rashid & Co Associates", "Consulting", "Karachi"),
    ("Faisal General Trading", "Trading", "Peshawar"),
    ("Global Connect Pakistan", "Technology", "Islamabad"),
    ("Pakistan SME Federation", "Association", "Karachi"),
]

LEAD_TITLES = [
    "ERP System for Wholesale Operations",
    "Inventory Management Setup",
    "Multi-Branch POS Integration",
    "Finance Module for Distribution",
    "HR & Payroll System",
    "Supply Chain Digitization",
    "Sales Force Automation",
    "Purchase Order Management",
    "Customer Portal Access",
    "Warehouse Management System",
    "Annual Subscription Renewal",
    "Module Upgrade - Restaurant",
    "Fleet & Logistics Module",
    "Export Documentation System",
    "Custom Dashboard Requirements",
]


# ═══════════════════════════════════════════════════════════════════════════════
# MAIN SEED FUNCTION
# ═══════════════════════════════════════════════════════════════════════════════

async def seed_organization(
    session: AsyncSession,
    name: str,
    slug: str,
    email: str,
    password: str,
    is_demo: bool,
    industry: str = "general",
) -> tuple[Organization, User] | tuple[None, None]:
    """Create org + admin user. Returns (None, None) if slug already exists."""
    existing = (await session.execute(
        select(Organization).where(Organization.slug == slug)
    )).scalar_one_or_none()
    if existing:
        log.info("  ↳ Org '%s' already exists — skipping", slug)
        existing_user = (await session.execute(
            select(User).where(User.organization_id == existing.id, User.is_superuser == True)
        )).scalars().first()
        return existing, existing_user

    log.info("  ↳ Creating org: %s (%s)", name, slug)
    org = Organization(
        name=name, slug=slug, email=email,
        country="Pakistan", currency="PKR",
        plan=SubscriptionPlan.ENTERPRISE,
        status=OrganizationStatus.ACTIVE,
        is_demo=is_demo,
        max_users=200, max_warehouses=20,
        industry=industry,
        enabled_modules=[
            "sales", "purchasing", "inventory", "finance",
            "hr", "crm", "reporting", "settings",
        ],
        trial_ends_at=None,
        subscription_ends_at=datetime(2030, 12, 31, tzinfo=timezone.utc),
    )
    session.add(org)
    await session.flush()

    session.add(OrganizationSettings(
        organization_id=org.id,
        tax_rate=17.0,
        invoice_prefix="INV",
        payment_terms_days=30,
    ))

    fn, ln = gen_person_name()
    user = User(
        organization_id=org.id,
        email=email,
        hashed_password=get_password_hash(password),
        first_name=fn, last_name=ln,
        is_superuser=True,
        status=UserStatus.ACTIVE,
        email_verified=True,
    )
    session.add(user)
    await session.flush()
    return org, user


async def seed_chart_of_accounts(session: AsyncSession, org_id: uuid.UUID) -> dict[str, Account]:
    """Seed standard chart of accounts. Returns dict keyed by account code."""
    existing = (await session.execute(
        select(Account).where(Account.organization_id == org_id)
    )).scalars().all()
    if existing:
        return {a.code: a for a in existing}

    accounts_data = [
        ("1000", "Cash in Hand",        AccountType.ASSET,     AccountSubType.CASH),
        ("1010", "HBL Current Account", AccountType.ASSET,     AccountSubType.BANK),
        ("1011", "MCB Savings Account", AccountType.ASSET,     AccountSubType.BANK),
        ("1100", "Accounts Receivable", AccountType.ASSET,     AccountSubType.ACCOUNTS_RECEIVABLE),
        ("1200", "Inventory - Goods",   AccountType.ASSET,     AccountSubType.INVENTORY),
        ("1201", "Inventory - Packaging",AccountType.ASSET,    AccountSubType.INVENTORY),
        ("1500", "Office Equipment",    AccountType.ASSET,     AccountSubType.FIXED_ASSET),
        ("1501", "Furniture & Fixtures",AccountType.ASSET,     AccountSubType.FIXED_ASSET),
        ("1502", "Vehicles",            AccountType.ASSET,     AccountSubType.FIXED_ASSET),
        ("2000", "Accounts Payable",    AccountType.LIABILITY,  AccountSubType.ACCOUNTS_PAYABLE),
        ("2100", "GST Payable",         AccountType.LIABILITY,  AccountSubType.TAX_PAYABLE),
        ("2200", "Short-Term Bank Loan",AccountType.LIABILITY,  AccountSubType.SHORT_TERM_LOAN),
        ("2201", "Salary Payable",      AccountType.LIABILITY,  AccountSubType.ACCOUNTS_PAYABLE),
        ("3000", "Share Capital",       AccountType.EQUITY,    AccountSubType.SHARE_CAPITAL),
        ("3100", "Retained Earnings",   AccountType.EQUITY,    AccountSubType.RETAINED_EARNINGS),
        ("4000", "Sales Revenue",       AccountType.REVENUE,   AccountSubType.SALES_REVENUE),
        ("4100", "Commission Income",   AccountType.REVENUE,   AccountSubType.OTHER_INCOME),
        ("4200", "Other Income",        AccountType.REVENUE,   AccountSubType.OTHER_INCOME),
        ("5000", "Cost of Goods Sold",  AccountType.EXPENSE,   AccountSubType.COST_OF_GOODS_SOLD),
        ("5100", "Salaries & Wages",    AccountType.EXPENSE,   AccountSubType.PAYROLL_EXPENSE),
        ("5200", "Rent Expense",        AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5201", "Utilities Expense",   AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5202", "Fuel & Transport",    AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5203", "Marketing Expense",   AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5204", "Office Supplies Exp", AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5205", "Bank Charges",        AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
        ("5206", "Miscellaneous Exp",   AccountType.EXPENSE,   AccountSubType.OPERATING_EXPENSE),
    ]

    accounts: dict[str, Account] = {}
    for code, name, acct_type, sub_type in accounts_data:
        a = Account(
            organization_id=org_id, code=code, name=name,
            type=acct_type, sub_type=sub_type,
            is_system=True, is_active=True,
            opening_balance=0, currency="PKR",
        )
        session.add(a)
        accounts[code] = a

    await session.flush()
    log.info("    ✓ Chart of accounts: %d accounts", len(accounts))
    return accounts


async def seed_warehouses(session: AsyncSession, org_id: uuid.UUID) -> list[Warehouse]:
    existing = (await session.execute(
        select(Warehouse).where(Warehouse.organization_id == org_id)
    )).scalars().all()
    if existing:
        return existing

    warehouses = [
        Warehouse(
            organization_id=org_id,
            name="Main Warehouse — Karachi",
            code="WH-KHI",
            type=WarehouseType.MAIN,
            address="Plot 47, SITE Area, Karachi",
            city="Karachi",
            is_active=True, is_default=True,
            allows_negative_stock=True,
        ),
        Warehouse(
            organization_id=org_id,
            name="Lahore Branch Warehouse",
            code="WH-LHR",
            type=WarehouseType.BRANCH,
            address="13-A, Johar Town, Lahore",
            city="Lahore",
            is_active=True, is_default=False,
            allows_negative_stock=True,
        ),
    ]
    for w in warehouses:
        session.add(w)
    await session.flush()
    log.info("    ✓ Warehouses: %d", len(warehouses))
    return warehouses


async def seed_uom(session: AsyncSession, org_id: uuid.UUID) -> UnitOfMeasure:
    existing = (await session.execute(
        select(UnitOfMeasure).where(UnitOfMeasure.organization_id == org_id)
    )).scalars().first()
    if existing:
        return existing

    uom = UnitOfMeasure(
        organization_id=org_id,
        name="Piece", abbreviation="Pc", category="piece",
    )
    session.add(uom)
    await session.flush()
    return uom


async def seed_products(
    session: AsyncSession,
    org_id: uuid.UUID,
    uom: UnitOfMeasure,
    warehouses: list[Warehouse],
) -> list[Product]:
    existing = (await session.execute(
        select(Product).where(Product.organization_id == org_id)
    )).scalars().all()
    if existing:
        log.info("    ↳ Products already exist (%d)", len(existing))
        return existing

    products: list[Product] = []
    sku_counter = 1

    for cat_name, items in PRODUCT_CATALOGUE:
        # Create category
        cat = ProductCategory(
            organization_id=org_id,
            name=cat_name,
            description=f"{cat_name} — General Trading Division",
        )
        session.add(cat)
        await session.flush()

        for item_name, cost, sale, tax_rate in items:
            sku = f"SKU-{sku_counter:04d}"
            barcode = f"620{sku_counter:010d}"
            p = Product(
                organization_id=org_id,
                sku=sku,
                name=item_name,
                category_id=cat.id,
                uom_id=uom.id,
                type=ProductType.STORABLE,
                status=ProductStatus.ACTIVE,
                cost_price=float(cost),
                sale_price=float(sale),
                min_sale_price=float(cost * 1.05),
                tax_rate=float(tax_rate),
                is_taxable=(tax_rate > 0),
                track_stock=True,
                reorder_point=20,
                reorder_qty=100,
                barcode=barcode,
            )
            session.add(p)
            products.append(p)
            sku_counter += 1

    await session.flush()
    log.info("    ✓ Products: %d", len(products))

    # Stock levels for each product in each warehouse
    for p in products:
        for wh in warehouses:
            qty = float(rng.randint(50, 500))
            sl = StockLevel(
                organization_id=org_id,
                product_id=p.id,
                warehouse_id=wh.id,
                quantity_on_hand=qty,
                quantity_reserved=float(rng.randint(0, int(qty * 0.1))),
                quantity_incoming=float(rng.randint(0, 50)),
                average_cost=p.cost_price,
            )
            session.add(sl)
            # Opening stock movement
            session.add(StockMovement(
                organization_id=org_id,
                product_id=p.id,
                warehouse_id=wh.id,
                movement_type=MovementType.OPENING,
                quantity=qty,
                quantity_before=0,
                quantity_after=qty,
                reference_type="opening",
                unit_cost=p.cost_price,
                notes="Opening stock balance",
            ))

    await session.flush()
    log.info("    ✓ Stock levels seeded for all products")
    return products


async def seed_customers(session: AsyncSession, org_id: uuid.UUID, n: int = 100) -> list[Customer]:
    existing = (await session.execute(
        select(Customer).where(Customer.organization_id == org_id)
    )).scalars().all()
    if existing:
        log.info("    ↳ Customers already exist (%d)", len(existing))
        return existing

    # Customer groups
    groups = []
    for g_name, disc, credit in [
        ("Retail Customers", 0, 50_000),
        ("Wholesale Clients", 5, 500_000),
        ("Corporate Accounts", 8, 2_000_000),
        ("VIP Distributors", 12, 5_000_000),
    ]:
        g = CustomerGroup(
            organization_id=org_id,
            name=g_name,
            discount_percent=disc,
            credit_limit=credit,
            payment_terms_days=30,
        )
        session.add(g)
        groups.append(g)
    await session.flush()

    customers: list[Customer] = []
    types = list(CustomerType)
    statuses = [CustomerStatus.ACTIVE] * 8 + [CustomerStatus.INACTIVE] * 2

    for i in range(n):
        fn, ln = gen_person_name()
        c_type = types[i % len(types)]
        c = Customer(
            organization_id=org_id,
            code=f"C-{i+1:04d}",
            name=gen_company_name(i) if c_type in (CustomerType.WHOLESALE, CustomerType.DISTRIBUTOR, CustomerType.CORPORATE) else f"{fn} {ln}",
            type=c_type,
            status=rng.choice(statuses),
            group_id=rng.choice(groups).id,
            email=f"customer{i+1:03d}@{rng.choice(['gmail.com','yahoo.com','hotmail.com','business.pk'])}",
            phone=rand_phone(),
            contact_person=f"{fn} {ln}",
            area=rng.choice(AREAS),
            credit_limit=float(rng.choice([50000, 100000, 250000, 500000, 1000000])),
            payment_terms_days=rng.choice([7, 15, 30, 45, 60]),
            opening_balance=float(rng.randint(0, 50000)),
        )
        session.add(c)
        customers.append(c)

    await session.flush()
    log.info("    ✓ Customers: %d", len(customers))
    return customers


async def seed_vendors(session: AsyncSession, org_id: uuid.UUID, n: int = 40) -> list[Vendor]:
    existing = (await session.execute(
        select(Vendor).where(Vendor.organization_id == org_id)
    )).scalars().all()
    if existing:
        log.info("    ↳ Vendors already exist (%d)", len(existing))
        return existing

    vendors: list[Vendor] = []
    banks = ["HBL", "MCB", "UBL", "Meezan Bank", "Bank Alfalah", "Allied Bank", "Habib Metro"]

    for i in range(n):
        fn, ln = gen_person_name()
        v = Vendor(
            organization_id=org_id,
            code=f"V-{i+1:03d}",
            name=f"{gen_company_name(i + 10)} Suppliers",
            status=VendorStatus.ACTIVE,
            email=f"vendor{i+1:02d}@supplier.pk",
            phone=rand_phone(),
            contact_person=f"{fn} {ln}",
            payment_terms_days=rng.choice([7, 14, 30, 45]),
            credit_limit=float(rng.choice([100000, 250000, 500000, 1000000])),
            opening_balance=float(rng.randint(0, 100000)),
            bank_name=rng.choice(banks),
            bank_account=f"PK{rng.randint(10,99)}{''.join([str(rng.randint(0,9)) for _ in range(22)])}",
        )
        session.add(v)
        vendors.append(v)

    await session.flush()
    log.info("    ✓ Vendors: %d", len(vendors))
    return vendors


async def seed_invoices(
    session: AsyncSession,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    customers: list[Customer],
    products: list[Product],
    accounts: dict[str, Account],
    n: int = 150,
) -> list[Invoice]:
    existing = (await session.execute(
        select(Invoice).where(Invoice.organization_id == org_id)
    )).scalars().all()
    if existing:
        log.info("    ↳ Invoices already exist (%d)", len(existing))
        return existing

    invoices: list[Invoice] = []
    payment_methods = list(PaymentMethod)

    for i in range(n):
        cust = rng.choice(customers)
        inv_date = rand_date(365, 1)
        due_date = inv_date + timedelta(days=rng.choice([7, 15, 30, 45]))

        # 2-5 line items per invoice
        n_items = rng.randint(2, 5)
        inv_products = rng.sample(products, n_items)

        subtotal = 0.0
        tax_total = 0.0
        items_data = []
        for prod in inv_products:
            qty = float(rng.randint(1, 50))
            price = prod.sale_price
            disc_pct = float(rng.choice([0, 0, 0, 2, 5, 10]))
            tax_pct = prod.tax_rate
            line = qty * price
            disc = line * disc_pct / 100
            after_disc = line - disc
            tax = after_disc * tax_pct / 100
            line_total = after_disc + tax
            subtotal += after_disc
            tax_total += tax
            items_data.append((prod, qty, price, disc_pct, disc, tax_pct, tax, line_total))

        total = subtotal + tax_total

        # Determine status realistically
        status_roll = rng.random()
        if status_roll < 0.45:
            status = InvoiceStatus.PAID
            paid_amount = total
        elif status_roll < 0.60:
            status = InvoiceStatus.PARTIALLY_PAID
            paid_amount = round(total * rng.uniform(0.2, 0.8), 2)
        elif status_roll < 0.75:
            status = InvoiceStatus.OVERDUE
            paid_amount = 0.0
        elif status_roll < 0.85:
            status = InvoiceStatus.ISSUED
            paid_amount = 0.0
        else:
            status = InvoiceStatus.ISSUED
            paid_amount = 0.0

        balance_due = round(total - paid_amount, 2)

        inv = Invoice(
            organization_id=org_id,
            number=f"INV-{i+1:04d}",
            customer_id=cust.id,
            status=status,
            invoice_date=inv_date,
            due_date=due_date,
            subtotal=round(subtotal, 2),
            tax_amount=round(tax_total, 2),
            freight_charges=float(rng.choice([0, 0, 0, 200, 350, 500])),
            total_amount=round(total, 2),
            paid_amount=paid_amount,
            balance_due=balance_due,
            currency="PKR",
            created_by=user_id,
            notes="Standard payment terms apply.",
        )
        session.add(inv)
        await session.flush()

        for prod, qty, price, disc_pct, disc, tax_pct, tax, line_total in items_data:
            session.add(InvoiceItem(
                organization_id=org_id,
                invoice_id=inv.id,
                product_id=prod.id,
                description=prod.name,
                quantity=qty,
                unit_price=price,
                discount_percent=disc_pct,
                discount_amount=round(disc, 4),
                tax_percent=tax_pct,
                tax_amount=round(tax, 4),
                line_total=round(line_total, 4),
            ))

        # Payment record for paid/partial invoices
        if paid_amount > 0 and accounts.get("1010"):
            session.add(Payment(
                organization_id=org_id,
                number=f"RCP-{i+1:04d}",
                payment_type=PaymentType.CUSTOMER_RECEIPT,
                payment_method=rng.choice(payment_methods),
                status=PaymentStatus.CONFIRMED,
                payment_date=inv_date + timedelta(days=rng.randint(1, 15)),
                amount=paid_amount,
                currency="PKR",
                partner_id=cust.id,
                partner_type="customer",
                invoice_id=inv.id,
                account_id=accounts["1010"].id,
                reference=f"TRN-{rng.randint(100000, 999999)}",
            ))

        invoices.append(inv)

    await session.flush()
    log.info("    ✓ Invoices: %d", len(invoices))
    return invoices


async def seed_purchase_orders(
    session: AsyncSession,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    vendors: list[Vendor],
    products: list[Product],
    warehouses: list[Warehouse],
    n: int = 80,
) -> None:
    existing = (await session.execute(
        select(PurchaseOrder).where(PurchaseOrder.organization_id == org_id)
    )).scalars().first()
    if existing:
        log.info("    ↳ Purchase orders already exist")
        return

    statuses = [
        POStatus.RECEIVED, POStatus.RECEIVED, POStatus.RECEIVED,
        POStatus.APPROVED, POStatus.SENT,
        POStatus.PARTIALLY_RECEIVED, POStatus.DRAFT,
    ]

    for i in range(n):
        vendor = rng.choice(vendors)
        wh = rng.choice(warehouses)
        order_date = rand_date(300, 1)
        expected = order_date + timedelta(days=rng.choice([3, 7, 14, 21]))
        status = rng.choice(statuses)

        n_items = rng.randint(2, 6)
        po_products = rng.sample(products, n_items)

        subtotal = 0.0
        tax_total = 0.0
        items_data = []
        for prod in po_products:
            qty = float(rng.randint(20, 200))
            price = prod.cost_price
            tax = price * qty * prod.tax_rate / 100
            subtotal += price * qty
            tax_total += tax
            items_data.append((prod, qty, price, tax))

        total = subtotal + tax_total

        po = PurchaseOrder(
            organization_id=org_id,
            number=f"PO-{i+1:04d}",
            vendor_id=vendor.id,
            warehouse_id=wh.id,
            status=status,
            order_date=order_date,
            expected_date=expected,
            subtotal=round(subtotal, 2),
            tax_amount=round(tax_total, 2),
            total_amount=round(total, 2),
            paid_amount=round(total, 2) if status == POStatus.RECEIVED else 0.0,
            currency="PKR",
            created_by=user_id,
            notes="Please deliver within agreed timeline.",
        )
        session.add(po)
        await session.flush()

        for prod, qty, price, tax in items_data:
            session.add(PurchaseOrderItem(
                organization_id=org_id,
                order_id=po.id,
                product_id=prod.id,
                quantity_ordered=qty,
                quantity_received=qty if status in (POStatus.RECEIVED, POStatus.INVOICED) else 0.0,
                unit_price=price,
                tax_percent=prod.tax_rate,
                tax_amount=round(tax, 4),
                line_total=round(price * qty + tax, 4),
            ))

    await session.flush()
    log.info("    ✓ Purchase orders: %d", n)


async def seed_hr(
    session: AsyncSession,
    org_id: uuid.UUID,
    n_employees: int = 20,
) -> list[Employee]:
    existing = (await session.execute(
        select(Employee).where(Employee.organization_id == org_id)
    )).scalars().all()
    if existing:
        log.info("    ↳ Employees already exist (%d)", len(existing))
        return existing

    # Leave types
    for lt_name, lt_code, days in [
        ("Annual Leave", "AL", 18), ("Sick Leave", "SL", 10),
        ("Casual Leave", "CL", 7), ("Maternity Leave", "ML", 84),
    ]:
        session.add(LeaveType(
            organization_id=org_id,
            name=lt_name, code=lt_code,
            annual_days=days, is_paid=True,
        ))

    employees: list[Employee] = []
    emp_num = 1

    for dept_name, dept_code, designations_list in DEPARTMENTS_DATA:
        dept = Department(
            organization_id=org_id,
            name=dept_name,
            code=dept_code,
        )
        session.add(dept)
        await session.flush()

        for desig_name in designations_list:
            desig = Designation(
                organization_id=org_id,
                name=desig_name,
                department_id=dept.id,
            )
            session.add(desig)
            await session.flush()

            # 1 employee per designation until we hit the limit
            if emp_num > n_employees:
                break

            fn, ln = gen_person_name()
            joining = rand_date(1800, 30)
            salary = float(rng.choice([
                35000, 45000, 55000, 65000, 75000, 90000,
                110000, 130000, 150000, 200000,
            ]))
            emp = Employee(
                organization_id=org_id,
                employee_number=f"EMP-{emp_num:04d}",
                first_name=fn,
                last_name=ln,
                email=f"{fn.lower()}.{ln.lower()}{emp_num}@flowerp-demo.com",
                phone=rand_phone(),
                department_id=dept.id,
                designation_id=desig.id,
                employment_type=EmploymentType.FULL_TIME,
                status=EmployeeStatus.ACTIVE,
                joining_date=joining,
                basic_salary=salary,
                gender=rng.choice(["male", "female"]),
                city=rng.choice(CITIES),
            )
            session.add(emp)
            employees.append(emp)
            emp_num += 1

        if emp_num > n_employees:
            break

    await session.flush()

    # Attendance for last 30 days
    att_statuses = (
        [AttendanceStatus.PRESENT] * 7
        + [AttendanceStatus.LATE] * 1
        + [AttendanceStatus.HALF_DAY] * 1
        + [AttendanceStatus.ABSENT] * 1
    )
    for emp in employees:
        for d in range(30):
            att_date = days_ago(30 - d)
            if att_date.weekday() >= 6:  # skip Sunday
                continue
            st = rng.choice(att_statuses)
            session.add(Attendance(
                organization_id=org_id,
                employee_id=emp.id,
                attendance_date=att_date,
                status=st,
                check_in=time(8, rng.randint(55, 75) % 60, 0) if st != AttendanceStatus.ABSENT else None,
                check_out=time(17, rng.randint(0, 30), 0) if st not in (AttendanceStatus.ABSENT, AttendanceStatus.HALF_DAY) else None,
            ))

    await session.flush()
    log.info("    ✓ Employees: %d + attendance seeded", len(employees))
    return employees


async def seed_expenses(
    session: AsyncSession,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    vendors: list[Vendor],
    accounts: dict[str, Account],
) -> None:
    existing = (await session.execute(
        select(Expense).where(Expense.organization_id == org_id)
    )).scalars().first()
    if existing:
        log.info("    ↳ Expenses already exist")
        return

    exp_num = 1
    for cat_name, sub_items in EXPENSE_CATEGORIES_DATA:
        account = accounts.get("5201") or accounts.get("5200") or list(accounts.values())[0]
        cat = ExpenseCategory(
            organization_id=org_id,
            name=cat_name,
            account_id=account.id,
        )
        session.add(cat)
        await session.flush()

        for item_name in sub_items:
            for month_offset in range(6):   # 6 months of expenses
                exp_date = days_ago(rng.randint(month_offset * 30, (month_offset + 1) * 30))
                amount = rand_amount(5000, 80000)
                tax = round(amount * 0.17, 2) if "Bill" not in item_name else 0
                total = amount + tax
                exp = Expense(
                    organization_id=org_id,
                    number=f"EXP-{exp_num:04d}",
                    category_id=cat.id,
                    expense_date=exp_date,
                    amount=amount,
                    tax_amount=tax,
                    total_amount=total,
                    status=rng.choice([ExpenseStatus.PAID, ExpenseStatus.APPROVED, ExpenseStatus.SUBMITTED]),
                    description=f"{item_name} — {exp_date.strftime('%B %Y')}",
                    vendor_id=rng.choice(vendors).id if rng.random() > 0.4 else None,
                    payment_method=rng.choice(["cash", "bank_transfer", "cheque"]),
                    created_by=user_id,
                )
                session.add(exp)
                exp_num += 1

    await session.flush()
    log.info("    ✓ Expenses: %d", exp_num - 1)


async def seed_journal_entries(
    session: AsyncSession,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    accounts: dict[str, Account],
) -> None:
    existing = (await session.execute(
        select(JournalEntry).where(JournalEntry.organization_id == org_id)
    )).scalars().first()
    if existing:
        log.info("    ↳ Journal entries already exist")
        return

    cash = accounts.get("1000")
    bank = accounts.get("1010")
    revenue = accounts.get("4000")
    cogs = accounts.get("5000")
    inventory = accounts.get("1200")
    payroll_exp = accounts.get("5100")
    salary_pay = accounts.get("2201")
    ar = accounts.get("1100")

    entries = [
        # Monthly revenue recognition
        ("JV-0001", days_ago(30), "Monthly Sales Revenue Recognition",
         [(revenue, 0, 1_250_000), (ar, 1_250_000, 0)]),
        ("JV-0002", days_ago(60), "Monthly Sales Revenue Recognition",
         [(revenue, 0, 980_000), (ar, 980_000, 0)]),
        ("JV-0003", days_ago(90), "Monthly Sales Revenue Recognition",
         [(revenue, 0, 1_100_000), (ar, 1_100_000, 0)]),
        # Cash receipts
        ("JV-0004", days_ago(25), "Customer Payment Received — Batch",
         [(cash, 850_000, 0), (ar, 0, 850_000)]),
        ("JV-0005", days_ago(55), "Customer Payment Received — Batch",
         [(bank, 720_000, 0), (ar, 0, 720_000)]),
        # COGS entries
        ("JV-0006", days_ago(30), "Cost of Goods Sold — Monthly",
         [(cogs, 875_000, 0), (inventory, 0, 875_000)]),
        ("JV-0007", days_ago(60), "Cost of Goods Sold — Monthly",
         [(cogs, 686_000, 0), (inventory, 0, 686_000)]),
        # Salary payments
        ("JV-0008", days_ago(5), "Salary Disbursement — Current Month",
         [(salary_pay, 1_850_000, 0), (bank, 0, 1_850_000)]),
        ("JV-0009", days_ago(35), "Salary Disbursement — Previous Month",
         [(salary_pay, 1_720_000, 0), (bank, 0, 1_720_000)]),
        # Payroll accrual
        ("JV-0010", days_ago(1), "Payroll Accrual — Current Month",
         [(payroll_exp, 1_850_000, 0), (salary_pay, 0, 1_850_000)]),
    ]

    for jv_num, entry_date, description, lines in entries:
        if not all(a for a, _, _ in lines):
            continue  # skip if any account is None

        je = JournalEntry(
            organization_id=org_id,
            number=jv_num,
            entry_date=entry_date,
            status=JournalEntryStatus.POSTED,
            description=description,
            created_by=user_id,
            posted_by=user_id,
        )
        session.add(je)
        await session.flush()

        for acct, dr, cr in lines:
            session.add(JournalEntryLine(
                organization_id=org_id,
                entry_id=je.id,
                account_id=acct.id,
                debit_amount=float(dr),
                credit_amount=float(cr),
                description=description,
            ))

    await session.flush()
    log.info("    ✓ Journal entries: %d", len(entries))


async def seed_crm(
    session: AsyncSession,
    org_id: uuid.UUID,
    user_id: uuid.UUID,
) -> None:
    existing = (await session.execute(
        select(Lead).where(Lead.organization_id == org_id)
    )).scalars().first()
    if existing:
        log.info("    ↳ CRM data already exists")
        return

    companies: list[CRMCompany] = []
    for c_name, c_industry, c_city in CRM_COMPANIES_DATA:
        company = CRMCompany(
            organization_id=org_id,
            name=c_name,
            industry=c_industry,
            city=c_city,
            country="Pakistan",
            phone=rand_phone(),
            email=f"info@{c_name.lower().replace(' ', '').replace('.','')[:15]}.pk",
            annual_revenue=float(rng.choice([5_000_000, 10_000_000, 25_000_000, 50_000_000])),
            employee_count=rng.choice([10, 25, 50, 100, 250]),
        )
        session.add(company)
        companies.append(company)

    await session.flush()

    # Contacts
    contacts: list[CRMContact] = []
    for i, company in enumerate(companies):
        fn, ln = gen_person_name()
        contact = CRMContact(
            organization_id=org_id,
            company_id=company.id,
            first_name=fn,
            last_name=ln,
            email=f"{fn.lower()}.{ln.lower()}@{company.name.lower().replace(' ','')[:10]}.pk",
            phone=rand_phone(),
            contact_type=ContactType.PROSPECT,
            job_title=rng.choice(["CEO", "GM", "Purchase Manager", "Director", "Owner"]),
        )
        session.add(contact)
        contacts.append(contact)

    await session.flush()

    # Leads
    lead_statuses = [
        LeadStatus.WON, LeadStatus.WON,
        LeadStatus.QUALIFIED, LeadStatus.PROPOSAL,
        LeadStatus.NEGOTIATION, LeadStatus.CONTACTED,
        LeadStatus.NEW, LeadStatus.LOST,
    ]
    lead_sources = list(LeadSource)

    for i, company in enumerate(companies):
        title = LEAD_TITLES[i % len(LEAD_TITLES)]
        status = rng.choice(lead_statuses)
        lead = Lead(
            organization_id=org_id,
            title=title,
            company_id=company.id,
            contact_id=contacts[i].id if i < len(contacts) else None,
            status=status,
            source=rng.choice(lead_sources),
            value=float(rng.choice([50000, 100000, 250000, 500000, 1000000])),
            probability=rng.choice([20, 40, 60, 75, 90, 100]),
            expected_close_date=rand_date(90, 1),
            assigned_to_id=user_id,
            notes=f"Prospect interested in FlowERP for {company.industry} operations.",
        )
        session.add(lead)
        await session.flush()

        # 2-3 activities per lead
        activity_types = list(ActivityType)
        for j in range(rng.randint(2, 4)):
            session.add(CRMActivity(
                organization_id=org_id,
                lead_id=lead.id,
                activity_type=rng.choice(activity_types),
                status=ActivityStatus.DONE,
                title=f"{rng.choice(['Follow-up call', 'Product demo', 'Send proposal', 'Meeting scheduled', 'Email sent'])} — {company.name}",
                notes=f"Discussed requirements and pricing. Next step: {rng.choice(['Send quotation', 'Schedule demo', 'Follow up next week', 'Awaiting approval'])}.",
                due_date=rand_date(60, 1),
                assigned_to_id=user_id,
            ))

    await session.flush()
    log.info("    ✓ CRM: %d companies, %d contacts, %d leads", len(companies), len(contacts), len(companies))


async def seed_demo_user(
    session: AsyncSession,
    org_id: uuid.UUID,
) -> None:
    """Create demo@flowerp.com user if not exists."""
    existing = (await session.execute(
        select(User).where(User.email == "demo@flowerp.com")
    )).scalar_one_or_none()
    if existing:
        log.info("    ↳ demo@flowerp.com already exists")
        return

    user = User(
        organization_id=org_id,
        email="demo@flowerp.com",
        hashed_password=get_password_hash("Demo@2026"),
        first_name="Demo",
        last_name="User",
        is_superuser=True,
        status=UserStatus.ACTIVE,
        email_verified=True,
    )
    session.add(user)
    await session.flush()
    log.info("    ✓ demo@flowerp.com created")


# ═══════════════════════════════════════════════════════════════════════════════
# ENTRYPOINT
# ═══════════════════════════════════════════════════════════════════════════════

async def main():
    db_url = (
        os.environ.get("DATABASE_URL_ASYNC")
        or os.environ.get("DATABASE_URL", "").replace("postgresql://", "postgresql+asyncpg://")
    )
    if not db_url:
        log.error("DATABASE_URL_ASYNC not set. Aborting.")
        sys.exit(1)

    # Strip sslmode param — asyncpg doesn't accept it in the URL
    if "sslmode=" in db_url:
        from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
        parsed = urlparse(db_url)
        params = {k: v for k, v in parse_qs(parsed.query).items() if k != "sslmode"}
        db_url = urlunparse(parsed._replace(query=urlencode(params, doseq=True)))

    engine = create_async_engine(
        db_url,
        echo=False,
        pool_pre_ping=True,
        connect_args={"ssl": "require"} if "supabase" in db_url else {},
    )
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        async with session.begin():

            # ── 1. QA Alpha ───────────────────────────────────────────────────
            log.info("── QA Alpha ─────────────────────────────────────────────")
            qa_alpha_org, qa_alpha_user = await seed_organization(
                session,
                name="QA Alpha Corporation",
                slug="qa-alpha-corp",
                email="qa-alpha@flowerp-test.dev",
                password="QaAlpha20260101!",
                is_demo=False,
                industry="general",
            )

            # ── 2. QA Beta ────────────────────────────────────────────────────
            log.info("── QA Beta ──────────────────────────────────────────────")
            qa_beta_org, qa_beta_user = await seed_organization(
                session,
                name="QA Beta Corporation",
                slug="qa-beta-corp",
                email="qa-beta@flowerp-test.dev",
                password="QaBeta20260101!",
                is_demo=False,
                industry="general",
            )

            # ── 3. Demo Organization ──────────────────────────────────────────
            log.info("── Demo Organization ────────────────────────────────────")
            demo_org, demo_admin = await seed_organization(
                session,
                name="FlowERP Demo Company",
                slug="flowerp-demo",
                email="admin@flowerp-demo.pk",
                password="Demo@Admin2026!",
                is_demo=True,
                industry="general",
            )

            if demo_org and demo_admin:
                oid = demo_org.id
                uid_val = demo_admin.id

                log.info("  Seeding demo data for org: %s", demo_org.name)
                accounts = await seed_chart_of_accounts(session, oid)
                warehouses = await seed_warehouses(session, oid)
                uom = await seed_uom(session, oid)
                products = await seed_products(session, oid, uom, warehouses)
                customers = await seed_customers(session, oid, n=100)
                vendors = await seed_vendors(session, oid, n=40)
                await seed_invoices(session, oid, uid_val, customers, products, accounts, n=150)
                await seed_purchase_orders(session, oid, uid_val, vendors, products, warehouses, n=80)
                await seed_hr(session, oid, n_employees=20)
                await seed_expenses(session, oid, uid_val, vendors, accounts)
                await seed_journal_entries(session, oid, uid_val, accounts)
                await seed_crm(session, oid, uid_val)
                await seed_demo_user(session, oid)

    await engine.dispose()
    log.info("")
    log.info("═" * 60)
    log.info("  SEED COMPLETE")
    log.info("═" * 60)
    log.info("")
    log.info("  DEMO ORG")
    log.info("    URL slug : flowerp-demo")
    log.info("    Admin    : admin@flowerp-demo.pk  /  Demo@Admin2026!")
    log.info("    Demo user: demo@flowerp.com       /  Demo@2026")
    log.info("")
    log.info("  QA ALPHA")
    log.info("    Slug     : qa-alpha-corp")
    log.info("    Login    : qa-alpha@flowerp-test.dev  /  QaAlpha20260101!")
    log.info("")
    log.info("  QA BETA")
    log.info("    Slug     : qa-beta-corp")
    log.info("    Login    : qa-beta@flowerp-test.dev   /  QaBeta20260101!")
    log.info("═" * 60)


if __name__ == "__main__":
    asyncio.run(main())
