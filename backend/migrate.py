"""
Pre-start migration script — runs before uvicorn.
Adds any missing columns safely with IF NOT EXISTS.
Usage: python migrate.py
"""
import asyncio
import logging
import os

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)


async def run_migrations():
    from sqlalchemy.ext.asyncio import create_async_engine
    from sqlalchemy import text

    db_url = os.environ.get("DATABASE_URL_ASYNC") or os.environ.get("DATABASE_URL", "")
    if not db_url:
        log.error("DATABASE_URL_ASYNC not set — skipping migrations")
        return

    engine = create_async_engine(
        db_url,
        echo=False,
        connect_args={"prepare_threshold": None},
    )

    migrations = [
        # Organizations table
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE",
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ",
        "UPDATE organizations SET max_warehouses = 2 WHERE plan::text = 'trial' AND max_warehouses = 1",

        # Audit logs table
        """CREATE TABLE IF NOT EXISTS audit_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID,
            user_email VARCHAR(255),
            org_id UUID,
            org_slug VARCHAR(100),
            action VARCHAR(50) NOT NULL,
            resource VARCHAR(100),
            resource_id VARCHAR(100),
            detail TEXT,
            ip_address VARCHAR(45),
            user_agent VARCHAR(500),
            success BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_org_id ON audit_logs(org_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_user_id ON audit_logs(user_id)",
        "CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action)",
        # number uniqueness on business documents must be per-org, not global
        "DROP INDEX IF EXISTS ix_employees_employee_number",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_org_number ON employees(organization_id, employee_number)",
        "DROP INDEX IF EXISTS ix_invoices_number",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_org_number ON invoices(organization_id, number)",
        "DROP INDEX IF EXISTS ix_payments_number",
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_org_number ON payments(organization_id, number)",
        # Add missing columns to audit_logs (SoftDeleteMixin requires deleted_at)
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ",
        # Add signature column for tamper-evident audit logs
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS signature VARCHAR(64)",

        # ── School extended tables ────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS school_students (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            student_number VARCHAR(20) NOT NULL,
            name VARCHAR(255) NOT NULL,
            father_name VARCHAR(255),
            class_name VARCHAR(50),
            section VARCHAR(20),
            dob DATE,
            gender VARCHAR(10),
            phone VARCHAR(30),
            address TEXT,
            admission_date DATE,
            status VARCHAR(20) DEFAULT 'active',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_fee_collections (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            receipt_number VARCHAR(20) NOT NULL,
            student_id UUID NOT NULL REFERENCES school_students(id),
            month VARCHAR(50) NOT NULL,
            amount FLOAT DEFAULT 0,
            paid_amount FLOAT DEFAULT 0,
            discount FLOAT DEFAULT 0,
            balance FLOAT DEFAULT 0,
            payment_date DATE,
            payment_method VARCHAR(50),
            status VARCHAR(20) DEFAULT 'unpaid',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_attendance (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            student_id UUID NOT NULL REFERENCES school_students(id),
            date DATE NOT NULL,
            status VARCHAR(20) DEFAULT 'present',
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_teachers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            teacher_number VARCHAR(20) NOT NULL,
            name VARCHAR(200) NOT NULL,
            subject VARCHAR(100),
            phone VARCHAR(20),
            email VARCHAR(200),
            qualification VARCHAR(200),
            join_date DATE,
            salary FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'active',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_classes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            name VARCHAR(50) NOT NULL,
            section VARCHAR(20),
            class_teacher_id UUID REFERENCES school_teachers(id),
            capacity INTEGER DEFAULT 40,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        "ALTER TABLE school_students ADD COLUMN IF NOT EXISTS class_id UUID REFERENCES school_classes(id)",
        "ALTER TABLE school_students ADD COLUMN IF NOT EXISTS roll_number VARCHAR(20)",
        "ALTER TABLE school_students ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500)",
        "ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS voucher_number VARCHAR(30)",
        "ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS due_date DATE",
        "ALTER TABLE school_fee_collections ADD COLUMN IF NOT EXISTS fee_type VARCHAR(30) DEFAULT 'tuition'",
        """CREATE TABLE IF NOT EXISTS school_teacher_payroll (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            teacher_id UUID NOT NULL REFERENCES school_teachers(id),
            month VARCHAR(20) NOT NULL,
            basic_salary FLOAT DEFAULT 0,
            allowances FLOAT DEFAULT 0,
            deductions FLOAT DEFAULT 0,
            net_salary FLOAT DEFAULT 0,
            payment_date DATE,
            payment_method VARCHAR(30) DEFAULT 'bank',
            status VARCHAR(20) DEFAULT 'pending',
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_subjects (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            name VARCHAR(100) NOT NULL,
            code VARCHAR(20),
            class_id UUID REFERENCES school_classes(id),
            teacher_id UUID REFERENCES school_teachers(id),
            marks_total INTEGER DEFAULT 100,
            passing_marks INTEGER DEFAULT 40,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_timetable (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            class_id UUID NOT NULL REFERENCES school_classes(id),
            day VARCHAR(20) NOT NULL,
            period_number INTEGER NOT NULL,
            start_time VARCHAR(10),
            end_time VARCHAR(10),
            subject_id UUID REFERENCES school_subjects(id),
            teacher_id UUID REFERENCES school_teachers(id),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_exams (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            name VARCHAR(200) NOT NULL,
            class_id UUID REFERENCES school_classes(id),
            start_date DATE,
            end_date DATE,
            status VARCHAR(20) DEFAULT 'upcoming',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS school_exam_results (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            exam_id UUID NOT NULL REFERENCES school_exams(id),
            student_id UUID NOT NULL REFERENCES school_students(id),
            subject_id UUID NOT NULL REFERENCES school_subjects(id),
            marks_obtained FLOAT DEFAULT 0,
            grade VARCHAR(5),
            remarks VARCHAR(200),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",

        # ── Hospital extended tables ──────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS hospital_patients (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            patient_number VARCHAR(20) NOT NULL,
            name VARCHAR(255) NOT NULL,
            age INTEGER,
            gender VARCHAR(10),
            phone VARCHAR(30),
            address TEXT,
            blood_group VARCHAR(10),
            emergency_contact VARCHAR(255),
            emergency_phone VARCHAR(30),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS date_of_birth DATE",
        "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS mrn VARCHAR(30)",
        "ALTER TABLE hospital_patients ADD COLUMN IF NOT EXISTS allergies TEXT",
        """CREATE TABLE IF NOT EXISTS hospital_doctors (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            doctor_number VARCHAR(20) NOT NULL,
            name VARCHAR(255) NOT NULL,
            specialization VARCHAR(200),
            phone VARCHAR(30),
            email VARCHAR(200),
            qualification VARCHAR(300),
            consultation_fee FLOAT DEFAULT 0,
            availability TEXT,
            status VARCHAR(20) DEFAULT 'active',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        """CREATE TABLE IF NOT EXISTS hospital_opd_visits (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            visit_number VARCHAR(20) NOT NULL,
            patient_id UUID NOT NULL REFERENCES hospital_patients(id),
            doctor_id VARCHAR(255),
            visit_date TIMESTAMPTZ,
            chief_complaint TEXT,
            diagnosis TEXT,
            prescription TEXT,
            notes TEXT,
            fee_amount FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'waiting',
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE,
            deleted_at TIMESTAMPTZ
        )""",
        "ALTER TABLE hospital_opd_visits ADD COLUMN IF NOT EXISTS referring_doctor VARCHAR(255)",
        "ALTER TABLE hospital_opd_visits ADD COLUMN IF NOT EXISTS doctor_uuid UUID REFERENCES hospital_doctors(id)",

        # Industry-based dynamic modules
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS industry VARCHAR(50) DEFAULT 'general'",
        "ALTER TABLE organizations ADD COLUMN IF NOT EXISTS enabled_modules JSONB DEFAULT '[]'::jsonb",

        # ── Freight Forwarding — Shipments ────────────────────────────────
        """CREATE TABLE IF NOT EXISTS shipments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            reference_no VARCHAR(50) NOT NULL,
            bl_number VARCHAR(50),
            awb_number VARCHAR(50),
            booking_ref VARCHAR(50),
            mode VARCHAR(20) NOT NULL,
            freight_type VARCHAR(20),
            status VARCHAR(20) DEFAULT 'draft',
            shipper_name VARCHAR(200),
            shipper_address TEXT,
            consignee_name VARCHAR(200),
            consignee_address TEXT,
            notify_party VARCHAR(200),
            origin_port VARCHAR(100),
            origin_country VARCHAR(100),
            destination_port VARCHAR(100),
            destination_country VARCHAR(100),
            carrier VARCHAR(100),
            vessel_flight VARCHAR(100),
            etd TIMESTAMPTZ,
            eta TIMESTAMPTZ,
            atd TIMESTAMPTZ,
            ata TIMESTAMPTZ,
            description TEXT,
            packages INTEGER,
            gross_weight_kg NUMERIC(10,3),
            volume_cbm NUMERIC(10,3),
            chargeable_weight NUMERIC(10,3),
            freight_charges NUMERIC(14,2),
            local_charges NUMERIC(14,2),
            customs_duty NUMERIC(14,2),
            total_charges NUMERIC(14,2),
            currency VARCHAR(10) DEFAULT 'USD',
            internal_notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_shipments_org_id ON shipments(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_shipments_reference_no ON shipments(reference_no)",
        "CREATE INDEX IF NOT EXISTS ix_shipments_status ON shipments(status)",

        # ── Freight Forwarding — Fleet Vehicles ───────────────────────────
        """CREATE TABLE IF NOT EXISTS fleet_vehicles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            registration_no VARCHAR(30) NOT NULL,
            vehicle_type VARCHAR(20) NOT NULL,
            make VARCHAR(100),
            model VARCHAR(100),
            year INTEGER,
            capacity_tons NUMERIC(8,2),
            status VARCHAR(20) DEFAULT 'available',
            insurance_expiry TIMESTAMPTZ,
            fitness_expiry TIMESTAMPTZ,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_fleet_vehicles_org_id ON fleet_vehicles(organization_id)",

        # ── Freight Forwarding — Fleet Drivers ────────────────────────────
        """CREATE TABLE IF NOT EXISTS fleet_drivers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            name VARCHAR(200) NOT NULL,
            phone VARCHAR(20),
            license_no VARCHAR(50),
            license_expiry TIMESTAMPTZ,
            status VARCHAR(20) DEFAULT 'active',
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_fleet_drivers_org_id ON fleet_drivers(organization_id)",

        # ── Customs — Declarations ────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS customs_declarations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            declaration_no VARCHAR(50) NOT NULL,
            declaration_type VARCHAR(20) NOT NULL,
            status VARCHAR(20) DEFAULT 'draft',
            shipment_ref VARCHAR(50),
            importer_name VARCHAR(200),
            exporter_name VARCHAR(200),
            consignee_name VARCHAR(200),
            country_of_origin VARCHAR(100),
            country_of_destination VARCHAR(100),
            port_of_entry VARCHAR(100),
            hs_codes JSONB DEFAULT '[]'::jsonb,
            goods_description TEXT,
            packages INTEGER,
            gross_weight_kg NUMERIC(10,3),
            customs_value NUMERIC(14,2),
            duty_amount NUMERIC(14,2),
            tax_amount NUMERIC(14,2),
            total_charges NUMERIC(14,2),
            currency VARCHAR(10) DEFAULT 'USD',
            submission_date TIMESTAMPTZ,
            clearance_date TIMESTAMPTZ,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_customs_declarations_org_id ON customs_declarations(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_customs_declarations_no ON customs_declarations(declaration_no)",

        # ── Customs — HS Codes ────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS hs_codes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code VARCHAR(20) NOT NULL,
            description TEXT NOT NULL,
            unit VARCHAR(50),
            duty_rate NUMERIC(6,3),
            notes TEXT,
            organization_id UUID,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_hs_codes_code ON hs_codes(code)",

        # ── Customs — Documents ───────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS customs_documents (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            declaration_id UUID,
            shipment_ref VARCHAR(50),
            document_type VARCHAR(50) NOT NULL,
            name VARCHAR(200) NOT NULL,
            reference_no VARCHAR(100),
            file_url VARCHAR(1000),
            file_size INTEGER,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_customs_documents_org_id ON customs_documents(organization_id)",

        # ── Fleet — Trips ─────────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS fleet_trips (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            trip_no VARCHAR(50) NOT NULL,
            vehicle_id UUID REFERENCES fleet_vehicles(id),
            driver_id UUID REFERENCES fleet_drivers(id),
            status VARCHAR(20) DEFAULT 'planned',
            origin VARCHAR(200),
            destination VARCHAR(200),
            departure_at TIMESTAMPTZ,
            arrival_at TIMESTAMPTZ,
            distance_km NUMERIC(10,2),
            fuel_used_liters NUMERIC(10,2),
            fuel_cost NUMERIC(12,2),
            cargo_description TEXT,
            shipment_ref VARCHAR(50),
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_fleet_trips_org_id ON fleet_trips(organization_id)",

        # ── Fleet — Maintenance ───────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS fleet_maintenance (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            vehicle_id UUID NOT NULL REFERENCES fleet_vehicles(id),
            maintenance_type VARCHAR(30) NOT NULL,
            status VARCHAR(20) DEFAULT 'scheduled',
            description TEXT,
            vendor VARCHAR(200),
            scheduled_date TIMESTAMPTZ,
            completed_date TIMESTAMPTZ,
            cost NUMERIC(12,2),
            odometer_km INTEGER,
            notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_fleet_maintenance_org_id ON fleet_maintenance(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_fleet_maintenance_vehicle_id ON fleet_maintenance(vehicle_id)",

        # ── Job Orders ────────────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS job_orders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            job_no VARCHAR(50) NOT NULL,
            job_type VARCHAR(20) NOT NULL,
            status VARCHAR(20) DEFAULT 'draft',
            shipment_ref VARCHAR(50), declaration_no VARCHAR(50), quotation_ref VARCHAR(50),
            customer_name VARCHAR(200), customer_ref VARCHAR(100),
            shipper_name VARCHAR(200), consignee_name VARCHAR(200), agent_name VARCHAR(200),
            mode VARCHAR(20), carrier VARCHAR(100), vessel_flight VARCHAR(100),
            origin_port VARCHAR(100), destination_port VARCHAR(100),
            origin_country VARCHAR(100), destination_country VARCHAR(100),
            description TEXT, packages INTEGER,
            gross_weight_kg NUMERIC(10,3), volume_cbm NUMERIC(10,3), chargeable_weight NUMERIC(10,3),
            etd TIMESTAMPTZ, eta TIMESTAMPTZ,
            selling_total NUMERIC(14,2), buying_total NUMERIC(14,2), profit NUMERIC(14,2),
            currency VARCHAR(10) DEFAULT 'USD',
            charges JSONB DEFAULT '[]'::jsonb,
            assigned_to VARCHAR(200), internal_notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_job_orders_org_id ON job_orders(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_job_orders_job_no ON job_orders(job_no)",
        "CREATE INDEX IF NOT EXISTS ix_job_orders_status ON job_orders(status)",

        # ── Quotations ────────────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS quotations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            quote_no VARCHAR(50) NOT NULL,
            status VARCHAR(20) DEFAULT 'draft',
            customer_name VARCHAR(200), customer_email VARCHAR(255), customer_ref VARCHAR(100),
            mode VARCHAR(20), origin_port VARCHAR(100), destination_port VARCHAR(100),
            origin_country VARCHAR(100), destination_country VARCHAR(100),
            carrier VARCHAR(100), freight_type VARCHAR(20),
            description TEXT, packages INTEGER,
            gross_weight_kg NUMERIC(10,3), volume_cbm NUMERIC(10,3),
            rate_lines JSONB DEFAULT '[]'::jsonb,
            total_amount NUMERIC(14,2), currency VARCHAR(10) DEFAULT 'USD',
            valid_until TIMESTAMPTZ, transit_days INTEGER,
            notes TEXT, terms TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_quotations_org_id ON quotations(organization_id)",

        # ── Rate Cards ────────────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS rate_cards (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            name VARCHAR(200) NOT NULL,
            mode VARCHAR(20), carrier VARCHAR(100),
            origin_port VARCHAR(100), destination_port VARCHAR(100), freight_type VARCHAR(20),
            rate_lines JSONB DEFAULT '[]'::jsonb,
            currency VARCHAR(10) DEFAULT 'USD', transit_days INTEGER,
            effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ,
            is_active BOOLEAN DEFAULT TRUE, notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_rate_cards_org_id ON rate_cards(organization_id)",

        # ── Freight Invoices ──────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS freight_invoices (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            invoice_no VARCHAR(50) NOT NULL,
            invoice_type VARCHAR(30) DEFAULT 'freight_invoice',
            status VARCHAR(20) DEFAULT 'draft',
            job_no VARCHAR(50), shipment_ref VARCHAR(50), quotation_ref VARCHAR(50),
            billed_to_name VARCHAR(200), billed_to_address TEXT, billed_to_email VARCHAR(255),
            origin VARCHAR(200), destination VARCHAR(200), bl_awb VARCHAR(100), carrier VARCHAR(100),
            line_items JSONB DEFAULT '[]'::jsonb,
            subtotal NUMERIC(14,2), tax_rate NUMERIC(6,3), tax_amount NUMERIC(14,2),
            total_amount NUMERIC(14,2), paid_amount NUMERIC(14,2) DEFAULT 0,
            balance_due NUMERIC(14,2), currency VARCHAR(10) DEFAULT 'USD',
            issue_date TIMESTAMPTZ, due_date TIMESTAMPTZ, paid_date TIMESTAMPTZ,
            notes TEXT, payment_terms VARCHAR(100),
            created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_freight_invoices_org_id ON freight_invoices(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_freight_invoices_status ON freight_invoices(status)",

        # ── Containers ────────────────────────────────────────────────────
        """CREATE TABLE IF NOT EXISTS containers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id UUID NOT NULL REFERENCES organizations(id),
            container_no VARCHAR(20) NOT NULL,
            seal_no VARCHAR(30),
            container_type VARCHAR(10) NOT NULL,
            status VARCHAR(20) DEFAULT 'empty',
            shipment_ref VARCHAR(50), job_no VARCHAR(50), bl_number VARCHAR(50),
            shipping_line VARCHAR(100), vessel VARCHAR(100), voyage VARCHAR(50),
            origin_port VARCHAR(100), destination_port VARCHAR(100),
            gate_in TIMESTAMPTZ, loading_date TIMESTAMPTZ, eta TIMESTAMPTZ,
            discharge_date TIMESTAMPTZ, gate_out TIMESTAMPTZ, return_date TIMESTAMPTZ,
            cargo_description TEXT,
            gross_weight_kg NUMERIC(10,3), tare_weight_kg NUMERIC(10,3), net_weight_kg NUMERIC(10,3),
            packages INTEGER, free_days INTEGER DEFAULT 7,
            demurrage_per_day NUMERIC(10,2), notes TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(),
            is_deleted BOOLEAN DEFAULT FALSE
        )""",
        "CREATE INDEX IF NOT EXISTS ix_containers_org_id ON containers(organization_id)",
        "CREATE INDEX IF NOT EXISTS ix_containers_container_no ON containers(container_no)",

        # ── Seed common HS Codes ──────────────────────────────────────────
        """INSERT INTO hs_codes (id, code, description, unit, duty_rate, created_at, updated_at, is_deleted)
           SELECT gen_random_uuid(), code, description, unit, duty_rate, NOW(), NOW(), FALSE
           FROM (VALUES
             ('8471.30', 'Portable automatic data processing machines (laptops)', 'pieces', 0.0),
             ('8517.12', 'Telephones for cellular networks (smartphones)', 'pieces', 5.0),
             ('6109.10', 'T-shirts, singlets of cotton, knitted', 'pieces', 20.0),
             ('8703.23', 'Motor cars, cylinder capacity 1000-1500cc', 'pieces', 50.0),
             ('2710.12', 'Light oils and preparations (motor spirit)', 'liters', 10.0),
             ('1006.30', 'Semi-milled or wholly milled rice', 'kg', 25.0),
             ('0901.11', 'Coffee, not roasted, not decaffeinated', 'kg', 0.0),
             ('3004.90', 'Other medicaments for retail sale', 'kg', 5.0),
             ('7208.51', 'Flat-rolled products of iron, width >= 600mm, >10mm thick', 'kg', 10.0),
             ('4011.10', 'New pneumatic tyres of rubber for motor cars', 'pieces', 20.0),
             ('8544.42', 'Electric conductors for voltage 80V-1000V', 'meters', 5.0),
             ('9403.60', 'Other wooden furniture', 'pieces', 25.0),
             ('3923.30', 'Carboys, bottles, flasks of plastics', 'kg', 15.0),
             ('2204.21', 'Wine in containers <= 2 litres', 'liters', 30.0),
             ('0207.12', 'Frozen chicken, not cut', 'kg', 35.0)
           ) AS t(code, description, unit, duty_rate)
           WHERE NOT EXISTS (SELECT 1 FROM hs_codes WHERE code = t.code AND organization_id IS NULL)""",

        # Restaurant tables: widen table_no column (was VARCHAR(20), needs ≥22 for QA timestamps)
        "ALTER TABLE restaurant_tables ALTER COLUMN table_no TYPE VARCHAR(100)",

        # Finance — journal_entries.number: replace global unique with per-org unique
        "ALTER TABLE journal_entries DROP CONSTRAINT IF EXISTS journal_entries_number_key",
        """DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'uq_journal_entries_org_number'
  ) THEN
    ALTER TABLE journal_entries
      ADD CONSTRAINT uq_journal_entries_org_number
      UNIQUE (organization_id, number);
  END IF;
END $$""",

        # Finance — seed default Chart of Accounts for orgs that have none
        """DO $$
DECLARE
  org_row RECORD;
BEGIN
  FOR org_row IN SELECT id FROM organizations WHERE is_deleted = FALSE LOOP
    IF (SELECT COUNT(*) FROM accounts WHERE organization_id = org_row.id AND is_deleted = FALSE) = 0 THEN
      INSERT INTO accounts
        (id, organization_id, code, name, type, sub_type,
         is_system, is_active, opening_balance, currency,
         created_at, updated_at, is_deleted)
      VALUES
        (gen_random_uuid(), org_row.id, '1000', 'Cash',               'asset',     'cash',               TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '1010', 'Bank Account',        'asset',     'bank',               TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '1100', 'Accounts Receivable', 'asset',     'accounts_receivable',TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '1200', 'Inventory',           'asset',     'inventory',          TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '1500', 'Fixed Assets',        'asset',     'fixed_asset',        TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '2000', 'Accounts Payable',    'liability', 'accounts_payable',   TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '2100', 'Tax Payable',         'liability', 'tax_payable',        TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '2200', 'Short-Term Loans',    'liability', 'short_term_loan',    TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '3000', 'Share Capital',       'equity',    'share_capital',      TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '3100', 'Retained Earnings',   'equity',    'retained_earnings',  TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '4000', 'Sales Revenue',       'revenue',   'sales_revenue',      TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '4100', 'Other Income',        'revenue',   'other_income',       TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '5000', 'Cost of Goods Sold',  'expense',   'cost_of_goods_sold', TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '5100', 'Operating Expenses',  'expense',   'operating_expense',  TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE),
        (gen_random_uuid(), org_row.id, '5200', 'Payroll Expense',     'expense',   'payroll_expense',    TRUE, TRUE, 0, 'PKR', NOW(), NOW(), FALSE);
    END IF;
  END LOOP;
END $$""",
    ]

    # Run each migration in its own transaction so one failure doesn't block others
    for sql in migrations:
        try:
            async with engine.begin() as conn:
                await conn.execute(text(sql.strip()))
            log.info(f"✓ Migration OK: {sql.strip()[:70]}...")
        except Exception as e:
            log.warning(f"Migration skipped (non-fatal): {e}")

    # Create platform owner account if not exists + set superadmin
    admin_email = os.environ.get("PLATFORM_ADMIN_EMAIL", "").strip()
    admin_password = os.environ.get("PLATFORM_ADMIN_PASSWORD", "").strip()

    if admin_email and admin_password:
        try:
            from passlib.context import CryptContext
            pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
            hashed = pwd_context.hash(admin_password)

            async with engine.begin() as conn:
                # Check if owner org exists
                org_result = await conn.execute(
                    text("SELECT id FROM organizations WHERE slug = 'suvora-tech' LIMIT 1")
                )
                org_row = org_result.fetchone()

                if not org_row:
                    # Create platform owner org
                    await conn.execute(text("""
                        INSERT INTO organizations
                            (id, name, slug, email, country, currency, timezone,
                             fiscal_year_start, plan, status, max_users, max_warehouses,
                             is_demo, created_at, updated_at, is_deleted)
                        VALUES
                            (gen_random_uuid(), 'Suvora Tech', 'suvora-tech', :email,
                             'Pakistan', 'USD', 'Asia/Karachi', 7,
                             'enterprise', 'active', 999, 999,
                             FALSE, NOW(), NOW(), FALSE)
                    """), {"email": admin_email})
                    log.info("✓ Platform owner org created: suvora-tech")

                # Get org id
                org_result = await conn.execute(
                    text("SELECT id FROM organizations WHERE slug = 'suvora-tech' LIMIT 1")
                )
                org_id = org_result.fetchone()[0]

                # Check if admin user exists
                user_result = await conn.execute(
                    text("SELECT id FROM users WHERE email = :email LIMIT 1"),
                    {"email": admin_email}
                )
                user_row = user_result.fetchone()

                if not user_row:
                    # Create admin user
                    await conn.execute(text("""
                        INSERT INTO users
                            (id, email, first_name, last_name, hashed_password,
                             organization_id, status, is_superuser,
                             failed_login_attempts, created_at, updated_at, is_deleted)
                        VALUES
                            (gen_random_uuid(), :email, 'Umer', 'Ayyan', :password,
                             :org_id, 'active', TRUE,
                             0, NOW(), NOW(), FALSE)
                    """), {"email": admin_email, "password": hashed, "org_id": org_id})
                    log.info(f"✓ Platform admin account created: {admin_email}")
                else:
                    # Just ensure superadmin flag is set
                    await conn.execute(
                        text("UPDATE users SET is_superuser = TRUE WHERE email = :email"),
                        {"email": admin_email}
                    )
                    log.info(f"✓ Superadmin flag set for: {admin_email}")

        except Exception as e:
            log.warning(f"Admin account setup skipped: {e}")

    await engine.dispose()
    log.info("✅ All migrations completed")


if __name__ == "__main__":
    asyncio.run(run_migrations())
