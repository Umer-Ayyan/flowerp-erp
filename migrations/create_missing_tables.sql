-- ============================================================
-- MISSING TABLES MIGRATION
-- Run this in Supabase SQL Editor
-- ============================================================

-- ── Assets ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS asset_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    name VARCHAR(150) NOT NULL,
    description TEXT,
    depreciation_method VARCHAR(30) DEFAULT 'straight_line',
    useful_life_years INTEGER DEFAULT 5,
    salvage_percent FLOAT DEFAULT 10.0,
    depreciation_rate FLOAT DEFAULT 20.0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    asset_code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES asset_categories(id),
    status VARCHAR(20) DEFAULT 'active',
    purchase_date DATE NOT NULL,
    purchase_price FLOAT DEFAULT 0,
    supplier VARCHAR(200),
    invoice_no VARCHAR(100),
    current_value FLOAT DEFAULT 0,
    accumulated_depreciation FLOAT DEFAULT 0,
    last_depreciation_date DATE,
    location VARCHAR(200),
    department VARCHAR(100),
    assigned_to_id UUID REFERENCES users(id),
    serial_number VARCHAR(100),
    model_number VARCHAR(100),
    brand VARCHAR(100),
    warranty_expiry DATE,
    disposal_date DATE,
    disposal_value FLOAT,
    disposal_reason TEXT,
    notes TEXT,
    image_url VARCHAR(500),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS asset_depreciations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    asset_id UUID NOT NULL REFERENCES assets(id),
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL,
    depreciation_amount FLOAT NOT NULL,
    book_value_before FLOAT NOT NULL,
    book_value_after FLOAT NOT NULL,
    depreciation_date DATE NOT NULL,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS asset_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    asset_id UUID NOT NULL REFERENCES assets(id),
    maintenance_type VARCHAR(30) DEFAULT 'scheduled',
    status VARCHAR(30) DEFAULT 'pending',
    description TEXT NOT NULL,
    done_by VARCHAR(200),
    cost FLOAT DEFAULT 0,
    scheduled_date DATE NOT NULL,
    completed_date DATE,
    next_maintenance_date DATE,
    findings TEXT,
    parts_replaced TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Services ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS service_contracts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    contract_no VARCHAR(50) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(30),
    customer_email VARCHAR(255),
    customer_address TEXT,
    contract_type VARCHAR(20) DEFAULT 'amc',
    status VARCHAR(20) DEFAULT 'draft',
    title VARCHAR(255) NOT NULL,
    description TEXT,
    scope_of_work TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    value FLOAT DEFAULT 0,
    billing_cycle VARCHAR(20) DEFAULT 'monthly',
    payment_terms INTEGER DEFAULT 30,
    covered_items JSONB DEFAULT '[]',
    inclusions TEXT,
    exclusions TEXT,
    visits_per_year INTEGER,
    response_time_hours INTEGER,
    assigned_team VARCHAR(200),
    notes TEXT,
    attachments JSONB DEFAULT '[]',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    job_no VARCHAR(50) NOT NULL,
    contract_id UUID REFERENCES service_contracts(id),
    assigned_to_id UUID REFERENCES users(id),
    status VARCHAR(30) DEFAULT 'open',
    priority VARCHAR(20) DEFAULT 'medium',
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(30),
    customer_email VARCHAR(255),
    customer_address TEXT,
    title VARCHAR(255) NOT NULL,
    problem_description TEXT,
    equipment_name VARCHAR(200),
    equipment_serial VARCHAR(100),
    equipment_model VARCHAR(100),
    reported_date DATE NOT NULL,
    scheduled_date DATE,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    diagnosis TEXT,
    resolution TEXT,
    technician_notes TEXT,
    is_billable BOOLEAN DEFAULT TRUE,
    labour_cost FLOAT DEFAULT 0,
    parts_cost FLOAT DEFAULT 0,
    travel_cost FLOAT DEFAULT 0,
    other_cost FLOAT DEFAULT 0,
    discount FLOAT DEFAULT 0,
    tax_amount FLOAT DEFAULT 0,
    total_amount FLOAT DEFAULT 0,
    invoice_no VARCHAR(50),
    is_invoiced BOOLEAN DEFAULT FALSE,
    customer_signature TEXT,
    customer_rating INTEGER,
    customer_feedback TEXT,
    attachments JSONB DEFAULT '[]',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_card_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    job_card_id UUID NOT NULL REFERENCES job_cards(id),
    item_type VARCHAR(20) DEFAULT 'labour',
    name VARCHAR(255) NOT NULL,
    description TEXT,
    qty FLOAT DEFAULT 1,
    unit VARCHAR(20) DEFAULT 'unit',
    unit_price FLOAT DEFAULT 0,
    discount FLOAT DEFAULT 0,
    line_total FLOAT DEFAULT 0,
    from_inventory BOOLEAN DEFAULT FALSE,
    product_id UUID,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Restaurant ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS menu_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    color VARCHAR(20),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    category_id UUID NOT NULL REFERENCES menu_categories(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price FLOAT NOT NULL,
    cost FLOAT DEFAULT 0,
    tax_rate FLOAT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE,
    is_vegetarian BOOLEAN DEFAULT FALSE,
    preparation_time INTEGER,
    image_url VARCHAR(500),
    variants JSONB DEFAULT '[]',
    allergens VARCHAR(255),
    sort_order INTEGER DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    table_no VARCHAR(20) NOT NULL,
    floor VARCHAR(50),
    zone VARCHAR(50),
    capacity INTEGER DEFAULT 4,
    status VARCHAR(20) DEFAULT 'available',
    current_order_id UUID,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    order_no VARCHAR(50) NOT NULL,
    table_id UUID REFERENCES restaurant_tables(id),
    order_type VARCHAR(20) DEFAULT 'dine_in',
    status VARCHAR(20) DEFAULT 'pending',
    customer_name VARCHAR(255),
    customer_phone VARCHAR(30),
    delivery_address TEXT,
    waiter VARCHAR(100),
    guests INTEGER DEFAULT 1,
    notes TEXT,
    subtotal FLOAT DEFAULT 0,
    discount_pct FLOAT DEFAULT 0,
    discount_amount FLOAT DEFAULT 0,
    tax_amount FLOAT DEFAULT 0,
    total FLOAT DEFAULT 0,
    paid_amount FLOAT DEFAULT 0,
    payment_method VARCHAR(20),
    paid_at TIMESTAMPTZ,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    order_id UUID NOT NULL REFERENCES restaurant_orders(id),
    menu_item_id UUID REFERENCES menu_items(id),
    item_name VARCHAR(255) NOT NULL,
    variant VARCHAR(100),
    qty FLOAT NOT NULL,
    unit_price FLOAT NOT NULL,
    discount FLOAT DEFAULT 0,
    tax_rate FLOAT DEFAULT 0,
    line_total FLOAT NOT NULL,
    notes VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending',
    kot_sent BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── POS ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pos_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    session_number VARCHAR(50) NOT NULL,
    cashier_id UUID NOT NULL REFERENCES users(id),
    opened_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    opening_cash NUMERIC(14,2) DEFAULT 0,
    closing_cash NUMERIC(14,2),
    total_sales NUMERIC(14,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'open',
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    customer_number VARCHAR(20) NOT NULL,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(200),
    points INTEGER DEFAULT 0,
    total_spent FLOAT DEFAULT 0,
    visits INTEGER DEFAULT 0,
    tier VARCHAR(20) DEFAULT 'standard',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    table_number VARCHAR(20) NOT NULL,
    capacity INTEGER DEFAULT 4,
    status VARCHAR(20) DEFAULT 'available',
    current_sale_id UUID,
    section VARCHAR(50),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    sale_number VARCHAR(50) NOT NULL,
    session_id UUID NOT NULL REFERENCES pos_sessions(id),
    customer_id UUID REFERENCES pos_customers(id),
    customer_name VARCHAR(255),
    table_id UUID REFERENCES pos_tables(id),
    subtotal NUMERIC(14,2) DEFAULT 0,
    discount_amount NUMERIC(14,2) DEFAULT 0,
    tax_amount NUMERIC(14,2) DEFAULT 0,
    total NUMERIC(14,2) DEFAULT 0,
    paid_amount NUMERIC(14,2) DEFAULT 0,
    change_amount NUMERIC(14,2) DEFAULT 0,
    payment_method VARCHAR(20) DEFAULT 'cash',
    status VARCHAR(20) DEFAULT 'completed',
    notes TEXT,
    loyalty_points_earned INTEGER DEFAULT 0,
    loyalty_points_redeemed INTEGER DEFAULT 0,
    receipt_printed BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_sale_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES pos_sales(id),
    product_id UUID NOT NULL,
    product_name VARCHAR(300) NOT NULL,
    product_sku VARCHAR(100),
    qty NUMERIC(12,3) NOT NULL,
    unit_price NUMERIC(14,2) NOT NULL,
    discount_pct NUMERIC(5,2) DEFAULT 0,
    line_total NUMERIC(14,2) NOT NULL,
    org_id UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_holds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    hold_number VARCHAR(20) NOT NULL,
    session_id UUID NOT NULL REFERENCES pos_sessions(id),
    customer_name VARCHAR(200),
    table_id UUID REFERENCES pos_tables(id),
    items TEXT NOT NULL,
    notes TEXT,
    total FLOAT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    name VARCHAR(100) NOT NULL,
    icon VARCHAR(10),
    color VARCHAR(20) DEFAULT '#7c3aed',
    sort_order INTEGER DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    name VARCHAR(200) NOT NULL,
    type VARCHAR(20) NOT NULL,
    value FLOAT NOT NULL,
    min_amount FLOAT DEFAULT 0,
    active BOOLEAN DEFAULT TRUE,
    valid_from DATE,
    valid_until DATE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    session_id UUID NOT NULL REFERENCES pos_sessions(id),
    description VARCHAR(300) NOT NULL,
    amount FLOAT NOT NULL,
    category VARCHAR(100),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_split_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    sale_id UUID NOT NULL REFERENCES pos_sales(id),
    payment_method VARCHAR(20) NOT NULL,
    amount FLOAT NOT NULL,
    reference VARCHAR(100),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Manufacturing ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS machines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    machine_no VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    machine_type VARCHAR(100),
    location VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active',
    capacity_per_hour FLOAT,
    capacity_unit VARCHAR(50),
    last_maintenance TIMESTAMPTZ,
    next_maintenance TIMESTAMPTZ,
    hourly_cost FLOAT DEFAULT 0,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bill_of_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    bom_no VARCHAR(50) NOT NULL,
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(255) NOT NULL,
    quantity FLOAT DEFAULT 1,
    unit VARCHAR(50) DEFAULT 'pcs',
    status VARCHAR(20) DEFAULT 'draft',
    version VARCHAR(20) DEFAULT '1.0',
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bom_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    bom_id UUID NOT NULL REFERENCES bill_of_materials(id),
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(255) NOT NULL,
    quantity FLOAT NOT NULL,
    unit VARCHAR(50) DEFAULT 'pcs',
    unit_cost FLOAT DEFAULT 0,
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS work_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    wo_no VARCHAR(50) NOT NULL,
    bom_id UUID REFERENCES bill_of_materials(id),
    machine_id UUID REFERENCES machines(id),
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(255) NOT NULL,
    planned_qty FLOAT NOT NULL,
    produced_qty FLOAT DEFAULT 0,
    rejected_qty FLOAT DEFAULT 0,
    unit VARCHAR(50) DEFAULT 'pcs',
    status VARCHAR(20) DEFAULT 'draft',
    planned_start TIMESTAMPTZ,
    planned_end TIMESTAMPTZ,
    actual_start TIMESTAMPTZ,
    actual_end TIMESTAMPTZ,
    warehouse_id UUID,
    notes TEXT,
    sales_order_id UUID,
    total_material_cost FLOAT DEFAULT 0,
    machine_cost FLOAT DEFAULT 0,
    labour_cost FLOAT DEFAULT 0,
    overhead_cost FLOAT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS work_order_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    work_order_id UUID NOT NULL REFERENCES work_orders(id),
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(255) NOT NULL,
    required_qty FLOAT NOT NULL,
    consumed_qty FLOAT DEFAULT 0,
    unit VARCHAR(50) DEFAULT 'pcs',
    unit_cost FLOAT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quality_checks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    qc_no VARCHAR(50) NOT NULL,
    work_order_id UUID NOT NULL REFERENCES work_orders(id),
    product_name VARCHAR(255) NOT NULL,
    checked_qty FLOAT DEFAULT 0,
    passed_qty FLOAT DEFAULT 0,
    failed_qty FLOAT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    checked_by VARCHAR(255),
    notes TEXT,
    parameters JSONB DEFAULT '{}',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── HR Departments fix ───────────────────────────────────────
-- departments table already exists but check if hr router uses correct path
-- No action needed — departments table exists
