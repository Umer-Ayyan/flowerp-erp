"""Demo data seeder — POST /auth/seed-demo-data"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date, timedelta
import uuid

from app.core.database import get_db
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User

from app.modules.inventory.models.product import Product, UnitOfMeasure, ProductType, ProductStatus
from app.modules.inventory.models.warehouse import Warehouse, WarehouseType
from app.modules.inventory.models.stock import StockLevel, StockMovement, MovementType
from app.modules.sales.models.customer import Customer, CustomerType, CustomerStatus
from app.modules.sales.models.order import SalesOrder, SalesOrderItem, SalesOrderStatus
from app.modules.purchasing.models.vendor import Vendor, VendorStatus
from app.modules.purchasing.models.purchase_order import PurchaseOrder, POStatus
from app.modules.school.models.school import Student, FeeCollection

router = APIRouter()

TODAY = date.today()


@router.post("/seed-demo-data")
async def seed_demo_data(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org_id = current_user.organization_id

    # Guard: check if demo data already seeded (any customer for this org)
    existing = await db.execute(
        select(Customer).where(Customer.organization_id == org_id, Customer.is_deleted == False).limit(1)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(400, detail="Demo data has already been seeded for this organisation.")

    summary = {}

    # ── 1. Warehouse ─────────────────────────────────────────────────────────
    warehouse = Warehouse(
        organization_id=org_id,
        name="Main Warehouse",
        code="WH-MAIN",
        type=WarehouseType.MAIN,
        city="Karachi",
        is_active=True,
        is_default=True,
        allows_negative_stock=True,
    )
    db.add(warehouse)
    await db.flush()
    summary["warehouse"] = warehouse.name

    # ── 2. Unit of Measure ────────────────────────────────────────────────────
    uom = UnitOfMeasure(
        organization_id=org_id,
        name="Piece",
        abbreviation="pcs",
        category="piece",
    )
    db.add(uom)
    await db.flush()

    # ── 3. Products with stock ────────────────────────────────────────────────
    products_data = [
        ("PRD-001", "Basmati Rice 25kg", 1800, 2200, 50),
        ("PRD-002", "Vegetable Oil 5L",  520,   650, 120),
        ("PRD-003", "Sugar 50kg Bag",    3200,  3700, 80),
        ("PRD-004", "Wheat Flour 20kg",  1100,  1350, 60),
        ("PRD-005", "Salt 1kg",          45,    65,   200),
    ]
    products = []
    for sku, name, cost, sale, qty in products_data:
        p = Product(
            organization_id=org_id,
            sku=sku,
            name=name,
            uom_id=uom.id,
            type=ProductType.STORABLE,
            status=ProductStatus.ACTIVE,
            cost_price=cost,
            sale_price=sale,
            track_stock=True,
        )
        db.add(p)
        await db.flush()

        # Stock level
        sl = StockLevel(
            organization_id=org_id,
            product_id=p.id,
            warehouse_id=warehouse.id,
            quantity_on_hand=qty,
            average_cost=cost,
        )
        db.add(sl)

        # Opening stock movement
        sm = StockMovement(
            organization_id=org_id,
            product_id=p.id,
            warehouse_id=warehouse.id,
            movement_type=MovementType.OPENING,
            quantity=qty,
            quantity_before=0,
            quantity_after=qty,
            unit_cost=cost,
            notes="Demo opening stock",
        )
        db.add(sm)
        products.append(p)

    summary["products"] = [p.name for p in products]

    # ── 4. Customers ──────────────────────────────────────────────────────────
    customers_data = [
        ("CUST-001", "Ahmed Traders",           "03001234567", "ahmed@ahmedtraders.pk"),
        ("CUST-002", "National Supply Co",      "03111234567", "info@nationalsupply.pk"),
        ("CUST-003", "Al-Barakah Enterprises",  "03211234567", "contact@albarakah.pk"),
    ]
    customers = []
    for code, name, phone, email in customers_data:
        c = Customer(
            organization_id=org_id,
            code=code,
            name=name,
            phone=phone,
            email=email,
            type=CustomerType.WHOLESALE,
            status=CustomerStatus.ACTIVE,
            credit_limit=500000,
            payment_terms_days=30,
        )
        db.add(c)
        customers.append(c)
    await db.flush()
    summary["customers"] = [c.name for c in customers]

    # ── 5. Sales Orders (2 confirmed, 2 items each) ────────────────────────────
    so_numbers = ["SO-2026-001", "SO-2026-002"]
    sales_orders = []
    for i, so_num in enumerate(so_numbers):
        cust = customers[i]
        item1_price = float(products[0].sale_price)
        item2_price = float(products[1].sale_price)
        item1_qty = 5
        item2_qty = 10
        subtotal = (item1_price * item1_qty) + (item2_price * item2_qty)

        so = SalesOrder(
            organization_id=org_id,
            number=so_num,
            customer_id=cust.id,
            warehouse_id=warehouse.id,
            status=SalesOrderStatus.CONFIRMED,
            order_date=TODAY - timedelta(days=7 - i * 3),
            expected_delivery_date=TODAY + timedelta(days=3),
            subtotal=subtotal,
            total_amount=subtotal,
            created_by=current_user.id,
        )
        db.add(so)
        await db.flush()

        for prod, qty, price in [
            (products[0], item1_qty, item1_price),
            (products[1], item2_qty, item2_price),
        ]:
            item = SalesOrderItem(
                organization_id=org_id,
                order_id=so.id,
                product_id=prod.id,
                quantity_ordered=qty,
                unit_price=price,
                line_total=qty * price,
            )
            db.add(item)
        sales_orders.append(so)

    summary["sales_orders"] = [so.number for so in sales_orders]

    # ── 6. Suppliers (Vendors) ────────────────────────────────────────────────
    vendors_data = [
        ("VEN-001", "Pakistan Agri Supplies",  "042-1234567",  "info@pakagri.pk"),
        ("VEN-002", "National Food Corporation","021-9876543",  "nfc@nfc.gov.pk"),
        ("VEN-003", "Al-Khair Trading Co",     "03331234567",  "sales@alkhair.pk"),
    ]
    vendors = []
    for code, name, phone, email in vendors_data:
        v = Vendor(
            organization_id=org_id,
            code=code,
            name=name,
            phone=phone,
            email=email,
            status=VendorStatus.ACTIVE,
            payment_terms_days=45,
        )
        db.add(v)
        vendors.append(v)
    await db.flush()
    summary["vendors"] = [v.name for v in vendors]

    # ── 7. Purchase Orders (2) ─────────────────────────────────────────────────
    po_numbers = ["PO-2026-001", "PO-2026-002"]
    purchase_orders = []
    for i, po_num in enumerate(po_numbers):
        vendor = vendors[i]
        po_total = float(products[i * 2].cost_price) * 20
        po = PurchaseOrder(
            organization_id=org_id,
            number=po_num,
            vendor_id=vendor.id,
            warehouse_id=warehouse.id,
            status=POStatus.APPROVED,
            order_date=TODAY - timedelta(days=14 - i * 3),
            expected_date=TODAY + timedelta(days=7),
            subtotal=po_total,
            total_amount=po_total,
            currency="PKR",
            created_by=current_user.id,
        )
        db.add(po)
        purchase_orders.append(po)
    await db.flush()
    summary["purchase_orders"] = [po.number for po in purchase_orders]

    # ── 8. Students ──────────────────────────────────────────────────────────
    students_data = [
        ("STU-001", "Ali Hassan",      "Hassan Ahmed",  "Class 5", "A", "male"),
        ("STU-002", "Fatima Zahra",    "Zahra Malik",   "Class 6", "B", "female"),
        ("STU-003", "Usman Farooq",    "Farooq Ahmed",  "Class 5", "A", "male"),
    ]
    students = []
    for num, name, father, cls, sec, gender in students_data:
        s = Student(
            organization_id=org_id,
            student_number=num,
            name=name,
            father_name=father,
            class_name=cls,
            section=sec,
            gender=gender,
            admission_date=TODAY - timedelta(days=180),
            status="active",
        )
        db.add(s)
        students.append(s)
    await db.flush()
    summary["students"] = [s.name for s in students]

    # ── 9. Fee Collections (2) ────────────────────────────────────────────────
    fee_collections = []
    for i, (student, month) in enumerate(zip(students[:2], ["January 2026", "February 2026"])):
        fee = FeeCollection(
            organization_id=org_id,
            receipt_number=f"FEE-2026-{i+1:03d}",
            student_id=student.id,
            month=month,
            amount=3500,
            paid_amount=3500,
            discount=0,
            balance=0,
            payment_date=TODAY - timedelta(days=30 - i * 15),
            payment_method="cash",
            status="paid",
            fee_type="tuition",
        )
        db.add(fee)
        fee_collections.append(fee)

    await db.commit()
    summary["fee_collections"] = len(fee_collections)

    return {
        "success": True,
        "message": "Demo data seeded successfully!",
        "seeded": summary,
    }
