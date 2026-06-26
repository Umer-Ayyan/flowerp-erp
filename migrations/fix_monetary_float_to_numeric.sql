-- Migration: Fix monetary FLOAT columns → NUMERIC
-- Run once against production DB (Supabase SQL editor or psql)
-- Safe: USING cast rounds existing values to 2 decimal places
-- All statements are idempotent (PostgreSQL ignores no-op type changes)

-- ── Restaurant ────────────────────────────────────────────────────────────────
ALTER TABLE menu_items
  ALTER COLUMN price        TYPE NUMERIC(14,4) USING price::numeric(14,4),
  ALTER COLUMN cost         TYPE NUMERIC(14,4) USING cost::numeric(14,4),
  ALTER COLUMN tax_rate     TYPE NUMERIC(5,2)  USING tax_rate::numeric(5,2);

ALTER TABLE restaurant_orders
  ALTER COLUMN subtotal        TYPE NUMERIC(14,2) USING subtotal::numeric(14,2),
  ALTER COLUMN discount_pct    TYPE NUMERIC(5,2)  USING discount_pct::numeric(5,2),
  ALTER COLUMN discount_amount TYPE NUMERIC(14,2) USING discount_amount::numeric(14,2),
  ALTER COLUMN tax_amount      TYPE NUMERIC(14,2) USING tax_amount::numeric(14,2),
  ALTER COLUMN total           TYPE NUMERIC(14,2) USING total::numeric(14,2),
  ALTER COLUMN paid_amount     TYPE NUMERIC(14,2) USING paid_amount::numeric(14,2);

ALTER TABLE order_items
  ALTER COLUMN qty        TYPE NUMERIC(14,4) USING qty::numeric(14,4),
  ALTER COLUMN unit_price TYPE NUMERIC(14,4) USING unit_price::numeric(14,4),
  ALTER COLUMN discount   TYPE NUMERIC(14,2) USING discount::numeric(14,2),
  ALTER COLUMN tax_rate   TYPE NUMERIC(5,2)  USING tax_rate::numeric(5,2),
  ALTER COLUMN line_total TYPE NUMERIC(14,2) USING line_total::numeric(14,2);

-- ── Hospital ──────────────────────────────────────────────────────────────────
ALTER TABLE hospital_opd_visits
  ALTER COLUMN fee_amount TYPE NUMERIC(14,2) USING fee_amount::numeric(14,2);

ALTER TABLE hospital_ipd_admissions
  ALTER COLUMN daily_rate    TYPE NUMERIC(14,2) USING daily_rate::numeric(14,2),
  ALTER COLUMN total_charges TYPE NUMERIC(14,2) USING total_charges::numeric(14,2);

ALTER TABLE hospital_lab_tests
  ALTER COLUMN fee TYPE NUMERIC(14,2) USING fee::numeric(14,2);

ALTER TABLE hospital_doctors
  ALTER COLUMN consultation_fee TYPE NUMERIC(14,2) USING consultation_fee::numeric(14,2);

ALTER TABLE hospital_appointments
  ALTER COLUMN fee TYPE NUMERIC(14,2) USING fee::numeric(14,2);

ALTER TABLE hospital_wards
  ALTER COLUMN daily_rate TYPE NUMERIC(14,2) USING daily_rate::numeric(14,2);

ALTER TABLE hospital_pharmacy
  ALTER COLUMN stock_qty    TYPE NUMERIC(14,4) USING stock_qty::numeric(14,4),
  ALTER COLUMN reorder_level TYPE NUMERIC(14,4) USING reorder_level::numeric(14,4),
  ALTER COLUMN unit_price   TYPE NUMERIC(14,4) USING unit_price::numeric(14,4);

ALTER TABLE hospital_prescription_items
  ALTER COLUMN qty_dispensed TYPE NUMERIC(14,4) USING qty_dispensed::numeric(14,4);

ALTER TABLE hospital_bills
  ALTER COLUMN subtotal    TYPE NUMERIC(14,2) USING subtotal::numeric(14,2),
  ALTER COLUMN discount    TYPE NUMERIC(14,2) USING discount::numeric(14,2),
  ALTER COLUMN tax         TYPE NUMERIC(14,2) USING tax::numeric(14,2),
  ALTER COLUMN total       TYPE NUMERIC(14,2) USING total::numeric(14,2),
  ALTER COLUMN paid_amount TYPE NUMERIC(14,2) USING paid_amount::numeric(14,2),
  ALTER COLUMN balance     TYPE NUMERIC(14,2) USING balance::numeric(14,2);

ALTER TABLE hospital_bill_items
  ALTER COLUMN qty        TYPE NUMERIC(14,4) USING qty::numeric(14,4),
  ALTER COLUMN unit_price TYPE NUMERIC(14,4) USING unit_price::numeric(14,4),
  ALTER COLUMN total      TYPE NUMERIC(14,2) USING total::numeric(14,2);

ALTER TABLE hospital_doctor_payroll
  ALTER COLUMN consultation_revenue TYPE NUMERIC(14,2) USING consultation_revenue::numeric(14,2),
  ALTER COLUMN fixed_salary         TYPE NUMERIC(14,2) USING fixed_salary::numeric(14,2),
  ALTER COLUMN total_amount         TYPE NUMERIC(14,2) USING total_amount::numeric(14,2);

-- ── School ────────────────────────────────────────────────────────────────────
ALTER TABLE school_teachers
  ALTER COLUMN salary TYPE NUMERIC(14,2) USING salary::numeric(14,2);

ALTER TABLE school_fee_collections
  ALTER COLUMN amount      TYPE NUMERIC(14,2) USING amount::numeric(14,2),
  ALTER COLUMN paid_amount TYPE NUMERIC(14,2) USING paid_amount::numeric(14,2),
  ALTER COLUMN discount    TYPE NUMERIC(14,2) USING discount::numeric(14,2),
  ALTER COLUMN balance     TYPE NUMERIC(14,2) USING balance::numeric(14,2);

ALTER TABLE school_teacher_payroll
  ALTER COLUMN basic_salary TYPE NUMERIC(14,2) USING basic_salary::numeric(14,2),
  ALTER COLUMN allowances   TYPE NUMERIC(14,2) USING allowances::numeric(14,2),
  ALTER COLUMN deductions   TYPE NUMERIC(14,2) USING deductions::numeric(14,2),
  ALTER COLUMN net_salary   TYPE NUMERIC(14,2) USING net_salary::numeric(14,2);

-- ── Services ──────────────────────────────────────────────────────────────────
ALTER TABLE service_contracts
  ALTER COLUMN value TYPE NUMERIC(14,2) USING value::numeric(14,2);

ALTER TABLE job_cards
  ALTER COLUMN labour_cost  TYPE NUMERIC(14,2) USING labour_cost::numeric(14,2),
  ALTER COLUMN parts_cost   TYPE NUMERIC(14,2) USING parts_cost::numeric(14,2),
  ALTER COLUMN travel_cost  TYPE NUMERIC(14,2) USING travel_cost::numeric(14,2),
  ALTER COLUMN other_cost   TYPE NUMERIC(14,2) USING other_cost::numeric(14,2),
  ALTER COLUMN discount     TYPE NUMERIC(14,2) USING discount::numeric(14,2),
  ALTER COLUMN tax_amount   TYPE NUMERIC(14,2) USING tax_amount::numeric(14,2),
  ALTER COLUMN total_amount TYPE NUMERIC(14,2) USING total_amount::numeric(14,2);

ALTER TABLE job_card_items
  ALTER COLUMN qty        TYPE NUMERIC(14,4) USING qty::numeric(14,4),
  ALTER COLUMN unit_price TYPE NUMERIC(14,4) USING unit_price::numeric(14,4),
  ALTER COLUMN discount   TYPE NUMERIC(14,2) USING discount::numeric(14,2),
  ALTER COLUMN line_total TYPE NUMERIC(14,2) USING line_total::numeric(14,2);

-- ── Assets ────────────────────────────────────────────────────────────────────
ALTER TABLE asset_categories
  ALTER COLUMN salvage_percent    TYPE NUMERIC(5,2) USING salvage_percent::numeric(5,2),
  ALTER COLUMN depreciation_rate  TYPE NUMERIC(5,2) USING depreciation_rate::numeric(5,2);

ALTER TABLE assets
  ALTER COLUMN purchase_price           TYPE NUMERIC(14,2) USING purchase_price::numeric(14,2),
  ALTER COLUMN current_value            TYPE NUMERIC(14,2) USING current_value::numeric(14,2),
  ALTER COLUMN accumulated_depreciation TYPE NUMERIC(14,2) USING accumulated_depreciation::numeric(14,2),
  ALTER COLUMN disposal_value           TYPE NUMERIC(14,2) USING disposal_value::numeric(14,2);

ALTER TABLE asset_depreciations
  ALTER COLUMN depreciation_amount TYPE NUMERIC(14,2) USING depreciation_amount::numeric(14,2),
  ALTER COLUMN book_value_before   TYPE NUMERIC(14,2) USING book_value_before::numeric(14,2),
  ALTER COLUMN book_value_after    TYPE NUMERIC(14,2) USING book_value_after::numeric(14,2);

ALTER TABLE asset_maintenance
  ALTER COLUMN cost TYPE NUMERIC(14,2) USING cost::numeric(14,2);

-- ── Manufacturing ─────────────────────────────────────────────────────────────
ALTER TABLE machines
  ALTER COLUMN hourly_cost TYPE NUMERIC(14,4) USING hourly_cost::numeric(14,4);

ALTER TABLE bill_of_materials
  ALTER COLUMN quantity TYPE NUMERIC(14,4) USING quantity::numeric(14,4);

ALTER TABLE bom_items
  ALTER COLUMN quantity  TYPE NUMERIC(14,4) USING quantity::numeric(14,4),
  ALTER COLUMN unit_cost TYPE NUMERIC(14,4) USING unit_cost::numeric(14,4);

ALTER TABLE work_orders
  ALTER COLUMN planned_qty          TYPE NUMERIC(14,4) USING planned_qty::numeric(14,4),
  ALTER COLUMN produced_qty         TYPE NUMERIC(14,4) USING produced_qty::numeric(14,4),
  ALTER COLUMN rejected_qty         TYPE NUMERIC(14,4) USING rejected_qty::numeric(14,4),
  ALTER COLUMN total_material_cost  TYPE NUMERIC(14,2) USING total_material_cost::numeric(14,2),
  ALTER COLUMN machine_cost         TYPE NUMERIC(14,2) USING machine_cost::numeric(14,2),
  ALTER COLUMN labour_cost          TYPE NUMERIC(14,2) USING labour_cost::numeric(14,2),
  ALTER COLUMN overhead_cost        TYPE NUMERIC(14,2) USING overhead_cost::numeric(14,2);

ALTER TABLE work_order_materials
  ALTER COLUMN required_qty TYPE NUMERIC(14,4) USING required_qty::numeric(14,4),
  ALTER COLUMN consumed_qty TYPE NUMERIC(14,4) USING consumed_qty::numeric(14,4),
  ALTER COLUMN unit_cost    TYPE NUMERIC(14,4) USING unit_cost::numeric(14,4);

ALTER TABLE quality_checks
  ALTER COLUMN checked_qty TYPE NUMERIC(14,4) USING checked_qty::numeric(14,4),
  ALTER COLUMN passed_qty  TYPE NUMERIC(14,4) USING passed_qty::numeric(14,4),
  ALTER COLUMN failed_qty  TYPE NUMERIC(14,4) USING failed_qty::numeric(14,4);

-- ── CRM ───────────────────────────────────────────────────────────────────────
ALTER TABLE leads
  ALTER COLUMN value TYPE NUMERIC(14,2) USING value::numeric(14,2);
