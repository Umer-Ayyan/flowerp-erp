"""
Demo data seeding service — populates a real org with realistic Pakistani sample data.
Called when a user clicks "Load Demo Data" in Settings.
"""

from datetime import date, timedelta
from decimal import Decimal
import logging
import uuid

log = logging.getLogger(__name__)

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.modules.inventory.models.warehouse import Warehouse
from app.modules.inventory.models.product import Product, ProductCategory, UnitOfMeasure, ProductStatus
from app.modules.inventory.models.stock import StockLevel
from app.modules.sales.models.customer import Customer, CustomerStatus, CustomerType
from app.modules.purchasing.models.vendor import Vendor, VendorStatus
from app.modules.sales.models.order import SalesOrder, SalesOrderItem, SalesOrderStatus
from app.modules.purchasing.models.purchase_order import PurchaseOrder, PurchaseOrderItem, POStatus


# ── Industry product sets ──────────────────────────────────────────────────────

PRODUCTS_BY_INDUSTRY = {
    "textile": [
        ("Cotton Fabric (White)", "TEX-001", "Fabric", 850, 620),
        ("Polyester Fabric", "TEX-002", "Fabric", 620, 450),
        ("Cotton Blend", "TEX-003", "Fabric", 1100, 820),
        ("Linen Fabric", "TEX-004", "Fabric", 1350, 980),
        ("Denim Fabric", "TEX-005", "Fabric", 950, 700),
    ],
    "restaurant": [
        ("Biryani (Full)", "RST-001", "Main Course", 450, 180),
        ("Nihari", "RST-002", "Main Course", 380, 150),
        ("Karahi Gosht", "RST-003", "Main Course", 550, 220),
        ("Naan (Plain)", "RST-004", "Bread", 40, 12),
        ("Roghni Naan", "RST-005", "Bread", 70, 20),
    ],
    "hospital": [
        ("Paracetamol 500mg", "MED-001", "Medicine", 25, 10),
        ("Amoxicillin 250mg", "MED-002", "Medicine", 85, 40),
        ("ORS Sachets", "MED-003", "Medicine", 30, 12),
        ("Surgical Gloves (Box)", "MED-004", "Supplies", 350, 200),
        ("Syringe 5ml", "MED-005", "Supplies", 15, 6),
    ],
    "school": [
        ("Notebook (200 pages)", "SCH-001", "Stationery", 80, 45),
        ("Ballpoint Pen (Box)", "SCH-002", "Stationery", 60, 30),
        ("Geometry Box", "SCH-003", "Stationery", 180, 90),
        ("A4 Paper Ream", "SCH-004", "Stationery", 650, 480),
        ("Whiteboard Marker", "SCH-005", "Stationery", 45, 20),
    ],
    "pos": [
        ("Coca-Cola 500ml", "POS-001", "Beverages", 80, 50),
        ("Pepsi 500ml", "POS-002", "Beverages", 75, 48),
        ("Mineral Water 1.5L", "POS-003", "Beverages", 50, 30),
        ("Lay's Chips (Classic)", "POS-004", "Snacks", 80, 55),
        ("Oreo Cookies", "POS-005", "Snacks", 120, 80),
    ],
    "default": [
        ("Product Alpha", "PRD-001", "General", 500, 380),
        ("Product Beta", "PRD-002", "General", 750, 560),
        ("Product Gamma", "PRD-003", "General", 320, 240),
        ("Product Delta", "PRD-004", "General", 980, 720),
        ("Product Epsilon", "PRD-005", "General", 220, 160),
    ],
}

CUSTOMERS = [
    ("Muhammad Ali Traders", "Karachi", "ali.traders@email.com", "0300-1234567", "CUST-001"),
    ("Ahmed Hassan & Co.", "Lahore", "ahmed.hassan@email.com", "0301-2345678", "CUST-002"),
    ("Fatima Khan Enterprises", "Islamabad", "fatima.khan@email.com", "0302-3456789", "CUST-003"),
]

SUPPLIERS = [
    ("Sara Ahmed Suppliers", "Karachi", "sara.ahmed@supply.com", "0303-4567890", "SUPP-001"),
    ("Ali Raza Distributors", "Lahore", "ali.raza@dist.com", "0304-5678901", "SUPP-002"),
    ("Zainab Imports", "Karachi", "zainab@imports.com", "0305-6789012", "SUPP-003"),
]

EMPLOYEES = [
    ("Muhammad", "Qasim", "EMP-001", 45000),
    ("Ayesha", "Siddiqui", "EMP-002", 38000),
    ("Hassan", "Raza", "EMP-003", 52000),
    ("Nadia", "Malik", "EMP-004", 35000),
    ("Usman", "Khan", "EMP-005", 60000),
]


async def _get_or_create_warehouse(org_id: uuid.UUID, db: AsyncSession) -> "Warehouse":
    result = await db.execute(
        select(Warehouse).where(Warehouse.organization_id == org_id, Warehouse.is_deleted == False).limit(1)
    )
    wh = result.scalar_one_or_none()
    if not wh:
        wh = Warehouse(
            organization_id=org_id,
            name="Main Warehouse",
            code="WH-MAIN",
            city="Karachi",
            is_active=True,
            allows_negative_stock=True,
        )
        db.add(wh)
        await db.flush()
    return wh


async def seed_demo_data(org_id: uuid.UUID, industry: str, db: AsyncSession) -> dict:
    """
    Seed realistic Pakistani demo data for a new organization.
    Each section is wrapped in try/except so missing modules don't crash the whole seed.
    Returns a summary dict of what was created.
    """
    today = date.today()
    summary: dict[str, int] = {}

    # ── Warehouse ────────────────────────────────────────────────────────────
    warehouse = await _get_or_create_warehouse(org_id, db)

    # ── Unit of Measure ──────────────────────────────────────────────────────
    uom_result = await db.execute(select(UnitOfMeasure).where(UnitOfMeasure.organization_id == org_id).limit(1))
    uom = uom_result.scalar_one_or_none()
    if not uom:
        uom = UnitOfMeasure(
            organization_id=org_id,
            name="Piece",
            abbreviation="Pcs",
            category="piece",
        )
        db.add(uom)
        await db.flush()

    # ── Products ─────────────────────────────────────────────────────────────
    products_data = PRODUCTS_BY_INDUSTRY.get(industry, PRODUCTS_BY_INDUSTRY["default"])
    categories: dict[str, ProductCategory] = {}
    products: list[Product] = []

    try:
        for name, sku, cat_name, price, cost in products_data:
            if cat_name not in categories:
                cat = ProductCategory(
                    organization_id=org_id,
                    name=cat_name,
                )
                db.add(cat)
                await db.flush()
                categories[cat_name] = cat

            p = Product(
                organization_id=org_id,
                name=name,
                sku=sku,
                category_id=categories[cat_name].id,
                uom_id=uom.id,
                sale_price=Decimal(str(price)),
                cost_price=Decimal(str(cost)),
                tax_rate=Decimal("17.0"),
                status=ProductStatus.ACTIVE,
                track_stock=True,
                reorder_point=10,
            )
            db.add(p)
            await db.flush()

            db.add(
                StockLevel(
                    organization_id=org_id,
                    product_id=p.id,
                    warehouse_id=warehouse.id,
                    quantity_on_hand=Decimal("100"),
                    quantity_reserved=Decimal("0"),
                    quantity_incoming=Decimal("0"),
                    average_cost=Decimal(str(cost)),
                )
            )
            products.append(p)

        summary["products"] = len(products)
    except Exception as e:
        log.warning("Demo seed skipped section products: %s", e)

    # ── Customers ────────────────────────────────────────────────────────────
    customer_objs: list[Customer] = []
    try:
        for cname, city, email, phone, code in CUSTOMERS:
            c = Customer(
                organization_id=org_id,
                code=code,
                name=cname,
                city=city,
                email=email,
                phone=phone,
                status=CustomerStatus.ACTIVE,
                type=CustomerType.RETAIL,
                credit_limit=Decimal("100000"),
                payment_terms_days=30,
            )
            db.add(c)
            customer_objs.append(c)
        await db.flush()
        summary["customers"] = len(customer_objs)
    except Exception as e:
        log.warning("Demo seed skipped section customers: %s", e)

    # ── Suppliers ────────────────────────────────────────────────────────────
    vendor_objs: list[Vendor] = []
    try:
        for vname, city, email, phone, code in SUPPLIERS:
            v = Vendor(
                organization_id=org_id,
                code=code,
                name=vname,
                city=city,
                email=email,
                phone=phone,
                status=VendorStatus.ACTIVE,
            )
            db.add(v)
            vendor_objs.append(v)
        await db.flush()
        summary["suppliers"] = len(vendor_objs)
    except Exception as e:
        log.warning("Demo seed skipped section suppliers: %s", e)

    # ── Sales Order ──────────────────────────────────────────────────────────
    try:
        if products and customer_objs:
            # Use a dummy created_by UUID (the org's first user)
            dummy_user_id = uuid.uuid4()
            from app.modules.auth.models.user import User

            user_res = await db.execute(select(User).where(User.organization_id == org_id).limit(1))
            user = user_res.scalar_one_or_none()
            if user:
                dummy_user_id = user.id

            p1, p2 = products[0], products[1] if len(products) > 1 else products[0]
            line1_total = float(p1.sale_price) * 5
            line2_total = float(p2.sale_price) * 3
            subtotal = line1_total + line2_total
            tax = subtotal * 0.17
            total = subtotal + tax

            so = SalesOrder(
                organization_id=org_id,
                number="SO-DEMO-001",
                customer_id=customer_objs[0].id,
                warehouse_id=warehouse.id,
                status=SalesOrderStatus.CONFIRMED,
                order_date=today,
                expected_delivery_date=today + timedelta(days=7),
                subtotal=subtotal,
                tax_amount=tax,
                total_amount=total,
                created_by=dummy_user_id,
                notes="Sample sales order — created by demo seed",
            )
            db.add(so)
            await db.flush()

            db.add(
                SalesOrderItem(
                    organization_id=org_id,
                    order_id=so.id,
                    product_id=p1.id,
                    quantity_ordered=5,
                    unit_price=float(p1.sale_price),
                    tax_percent=17.0,
                    tax_amount=float(p1.sale_price) * 5 * 0.17,
                    line_total=line1_total,
                )
            )
            db.add(
                SalesOrderItem(
                    organization_id=org_id,
                    order_id=so.id,
                    product_id=p2.id,
                    quantity_ordered=3,
                    unit_price=float(p2.sale_price),
                    tax_percent=17.0,
                    tax_amount=float(p2.sale_price) * 3 * 0.17,
                    line_total=line2_total,
                )
            )
            summary["sales_orders"] = 1
    except Exception as e:
        log.warning("Demo seed skipped section sales_orders: %s", e)

    # ── Purchase Order ───────────────────────────────────────────────────────
    try:
        if products and vendor_objs:
            dummy_user_id = uuid.uuid4()
            from app.modules.auth.models.user import User

            user_res = await db.execute(select(User).where(User.organization_id == org_id).limit(1))
            user = user_res.scalar_one_or_none()
            if user:
                dummy_user_id = user.id

            p1 = products[0]
            line_total = float(p1.cost_price) * 50
            tax = line_total * 0.17

            po = PurchaseOrder(
                organization_id=org_id,
                number="PO-DEMO-001",
                vendor_id=vendor_objs[0].id,
                warehouse_id=warehouse.id,
                status=POStatus.SUBMITTED,
                order_date=today,
                expected_date=today + timedelta(days=14),
                subtotal=line_total,
                tax_amount=tax,
                total_amount=line_total + tax,
                currency="PKR",
                created_by=dummy_user_id,
                notes="Sample purchase order — created by demo seed",
            )
            db.add(po)
            await db.flush()

            db.add(
                PurchaseOrderItem(
                    organization_id=org_id,
                    order_id=po.id,
                    product_id=p1.id,
                    quantity_ordered=50,
                    unit_price=float(p1.cost_price),
                    tax_percent=17.0,
                    tax_amount=float(p1.cost_price) * 50 * 0.17,
                    line_total=line_total,
                )
            )
            summary["purchase_orders"] = 1
    except Exception as e:
        log.warning("Demo seed skipped section purchase_orders: %s", e)

    # ── Employees ────────────────────────────────────────────────────────────
    try:
        from app.modules.hr.models.employee import Employee, EmployeeStatus, EmploymentType, Department, Designation

        dept = Department(
            organization_id=org_id,
            name="Operations",
            code="OPS",
        )
        db.add(dept)
        await db.flush()

        desig = Designation(
            organization_id=org_id,
            name="Executive",
            department_id=dept.id,
        )
        db.add(desig)
        await db.flush()

        for i, (first, last, emp_no, salary) in enumerate(EMPLOYEES):
            db.add(
                Employee(
                    organization_id=org_id,
                    employee_number=emp_no,
                    first_name=first,
                    last_name=last,
                    department_id=dept.id,
                    designation_id=desig.id,
                    city="Karachi",
                    basic_salary=salary,
                    status=EmployeeStatus.ACTIVE,
                    employment_type=EmploymentType.FULL_TIME,
                    joining_date=today - timedelta(days=90 + i * 15),
                )
            )
        summary["employees"] = len(EMPLOYEES)
    except Exception as e:
        log.warning("Demo seed skipped section employees: %s", e)

    # ── Industry: Restaurant ──────────────────────────────────────────────────
    if industry == "restaurant":
        try:
            from app.modules.restaurant.models.restaurant import MenuCategory, MenuItem, RestaurantTable, TableStatus

            rest_categories = [
                ("Main Course", "#e74c3c", 1),
                ("Bread & Rice", "#f39c12", 2),
                ("Beverages", "#2ecc71", 3),
            ]
            menu_items_data = [
                ("Biryani (Full)", "RST-M-001", "Main Course", 450, 180, 20),
                ("Nihari", "RST-M-002", "Main Course", 380, 150, 25),
                ("Karahi Gosht", "RST-M-003", "Main Course", 550, 220, 30),
                ("Haleem", "RST-M-004", "Main Course", 320, 130, 15),
                ("Naan (Plain)", "RST-M-005", "Bread & Rice", 40, 12, 5),
                ("Roghni Naan", "RST-M-006", "Bread & Rice", 70, 20, 8),
                ("Paratha", "RST-M-007", "Bread & Rice", 60, 18, 7),
                ("Steamed Rice", "RST-M-008", "Bread & Rice", 80, 30, 10),
                ("Lassi (Sweet)", "RST-M-009", "Beverages", 90, 30, 5),
                ("Soft Drink", "RST-M-010", "Beverages", 60, 35, 2),
            ]

            menu_cats: dict[str, MenuCategory] = {}
            for cat_name, color, sort in rest_categories:
                mc = MenuCategory(
                    organization_id=org_id,
                    name=cat_name,
                    color=color,
                    sort_order=sort,
                    is_active=True,
                )
                db.add(mc)
                await db.flush()
                menu_cats[cat_name] = mc

            for item_name, sku, cat_name, price, cost, prep_time in menu_items_data:
                db.add(
                    MenuItem(
                        organization_id=org_id,
                        category_id=menu_cats[cat_name].id,
                        name=item_name,
                        price=price,
                        cost=cost,
                        preparation_time=prep_time,
                        is_available=True,
                        tax_rate=0.0,
                    )
                )

            for t_no, capacity, zone in [("T-01", 4, "Indoor"), ("T-02", 6, "VIP")]:
                db.add(
                    RestaurantTable(
                        organization_id=org_id,
                        table_no=t_no,
                        capacity=capacity,
                        zone=zone,
                        status=TableStatus.AVAILABLE,
                    )
                )

            summary["menu_categories"] = len(rest_categories)
            summary["menu_items"] = len(menu_items_data)
            summary["tables"] = 2
        except Exception as e:
            log.warning("Demo seed skipped section restaurant: %s", e)

    # ── Industry: POS ────────────────────────────────────────────────────────
    elif industry == "pos":
        try:
            from app.modules.pos.models.pos import POSCategory

            pos_cats = [
                ("Beverages", "🥤", "#2980b9", 1),
                ("Snacks", "🍟", "#e67e22", 2),
                ("Grocery", "🛒", "#27ae60", 3),
            ]
            for cat_name, icon, color, sort in pos_cats:
                db.add(
                    POSCategory(
                        organization_id=org_id,
                        name=cat_name,
                        icon=icon,
                        color=color,
                        sort_order=sort,
                    )
                )
            summary["pos_categories"] = len(pos_cats)
        except Exception as e:
            log.warning("Demo seed skipped section pos: %s", e)

    # ── Industry: Hospital ────────────────────────────────────────────────────
    elif industry == "hospital":
        try:
            from app.modules.hospital.models.hospital import Doctor, Patient, Appointment

            doctors = [
                ("Dr. Muhammad Farooq", "D-001", "General Medicine", "0311-1234567", 1500),
                ("Dr. Ayesha Naz", "D-002", "Gynecology", "0312-2345678", 2000),
            ]
            doctor_objs: list[Doctor] = []
            for dname, dno, spec, phone, fee in doctors:
                d = Doctor(
                    organization_id=org_id,
                    doctor_number=dno,
                    name=dname,
                    specialization=spec,
                    phone=phone,
                    consultation_fee=fee,
                    status="active",
                )
                db.add(d)
                doctor_objs.append(d)
            await db.flush()

            patients_data = [
                ("P-001", "Khalid Mehmood", 35, "M", "0321-1234567", "A+"),
                ("P-002", "Sana Batool", 28, "F", "0322-2345678", "B+"),
                ("P-003", "Tariq Hussain", 50, "M", "0323-3456789", "O+"),
                ("P-004", "Zara Fatima", 22, "F", "0324-4567890", "AB+"),
                ("P-005", "Imran Abbas", 45, "M", "0325-5678901", "A-"),
            ]
            patient_objs: list[Patient] = []
            for pno, pname, age, gender, phone, bg in patients_data:
                p = Patient(
                    organization_id=org_id,
                    patient_number=pno,
                    name=pname,
                    age=age,
                    gender=gender,
                    phone=phone,
                    blood_group=bg,
                    address="Karachi",
                )
                db.add(p)
                patient_objs.append(p)
            await db.flush()

            for i, pat in enumerate(patient_objs[:3]):
                db.add(
                    Appointment(
                        organization_id=org_id,
                        appointment_number=f"APT-00{i + 1}",
                        patient_id=pat.id,
                        doctor_id=doctor_objs[i % 2].id,
                        appointment_date=today + timedelta(days=i),
                        appointment_time="10:00" if i % 2 == 0 else "14:00",
                        type="opd",
                        status="scheduled",
                        fee=doctor_objs[i % 2].consultation_fee,
                    )
                )

            summary["doctors"] = len(doctors)
            summary["patients"] = len(patients_data)
            summary["appointments"] = 3
        except Exception as e:
            log.warning("Demo seed skipped section hospital: %s", e)

    # ── Industry: School ─────────────────────────────────────────────────────
    elif industry == "school":
        try:
            from app.modules.school.models.school import Teacher, SchoolClass, Student

            teachers_data = [
                ("T-001", "Ustad Muhammad Saeed", "Mathematics", "0331-1234567", 40000),
                ("T-002", "Ustani Nadia Alam", "English", "0332-2345678", 38000),
            ]
            teacher_objs: list[Teacher] = []
            for tno, tname, subj, phone, salary in teachers_data:
                t = Teacher(
                    organization_id=org_id,
                    teacher_number=tno,
                    name=tname,
                    subject=subj,
                    phone=phone,
                    salary=salary,
                    join_date=today - timedelta(days=180),
                    status="active",
                )
                db.add(t)
                teacher_objs.append(t)
            await db.flush()

            classes_data = [
                ("Class 5", "A", 30),
                ("Class 6", "A", 30),
                ("Class 7", "A", 30),
            ]
            class_objs: list[SchoolClass] = []
            for i, (cname, section, cap) in enumerate(classes_data):
                sc = SchoolClass(
                    organization_id=org_id,
                    name=cname,
                    section=section,
                    capacity=cap,
                    class_teacher_id=teacher_objs[i % 2].id,
                )
                db.add(sc)
                class_objs.append(sc)
            await db.flush()

            student_names = [
                ("Ahmed Bilal", "Bilal Ahmed"),
                ("Fatima Noor", "Noor Ahmed"),
                ("Hassan Ali", "Ali Hassan"),
                ("Sara Rashid", "Rashid Hussain"),
                ("Umar Farooq", "Farooq Umar"),
                ("Mariam Khan", "Khan Akbar"),
                ("Zubair Ahmed", "Ahmed Zubair"),
                ("Amna Siddiqui", "Siddiqui Iqbal"),
                ("Bilal Raza", "Raza Bilal"),
                ("Hira Tariq", "Tariq Mehmood"),
            ]
            for i, (sname, fname) in enumerate(student_names):
                db.add(
                    Student(
                        organization_id=org_id,
                        student_number=f"STU-{str(i + 1).zfill(3)}",
                        name=sname,
                        father_name=fname,
                        class_id=class_objs[i % 3].id,
                        class_name=class_objs[i % 3].name,
                        section="A",
                        gender="M" if i % 2 == 0 else "F",
                        admission_date=today - timedelta(days=60),
                        status="active",
                        address="Karachi",
                    )
                )

            summary["teachers"] = len(teachers_data)
            summary["classes"] = len(classes_data)
            summary["students"] = len(student_names)
        except Exception as e:
            log.warning("Demo seed skipped section school: %s", e)

    await db.commit()
    return summary
