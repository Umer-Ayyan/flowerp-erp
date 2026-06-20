"""
Feature Registry
Defines all available custom features that can be enabled per organization.
Features are independent of modules — they add extra functionality within a module.
"""

from typing import TypedDict


class FeatureDef(TypedDict):
    key: str
    name: str
    description: str
    module: str          # Which module this feature belongs to
    is_premium: bool     # Requires paid plan


ALL_FEATURES: list[FeatureDef] = [
    # ── Restaurant ────────────────────────────────────────────────────────────
    {
        "key": "table_reservations",
        "name": "Table Reservations",
        "description": "Allow customers to book tables in advance with date/time slots",
        "module": "restaurant",
        "is_premium": False,
    },
    {
        "key": "loyalty_points",
        "name": "Loyalty Points",
        "description": "Earn and redeem points on every order",
        "module": "restaurant",
        "is_premium": True,
    },
    {
        "key": "online_menu",
        "name": "Online Menu / QR Code",
        "description": "Public menu page with QR code for customers to scan",
        "module": "restaurant",
        "is_premium": False,
    },
    {
        "key": "customer_feedback",
        "name": "Customer Feedback",
        "description": "Collect ratings and reviews after each order",
        "module": "restaurant",
        "is_premium": False,
    },
    {
        "key": "kitchen_zones",
        "name": "Kitchen Zones",
        "description": "Route KOT to different kitchen stations (grill, cold, drinks)",
        "module": "restaurant",
        "is_premium": True,
    },

    # ── Inventory ─────────────────────────────────────────────────────────────
    {
        "key": "batch_tracking",
        "name": "Batch / Lot Tracking",
        "description": "Track inventory by batch number and expiry date",
        "module": "inventory",
        "is_premium": True,
    },
    {
        "key": "serial_numbers",
        "name": "Serial Number Tracking",
        "description": "Track individual items by serial number",
        "module": "inventory",
        "is_premium": True,
    },
    {
        "key": "barcode_scanning",
        "name": "Barcode Scanning",
        "description": "Scan barcodes to add/find products",
        "module": "inventory",
        "is_premium": False,
    },

    # ── Sales ─────────────────────────────────────────────────────────────────
    {
        "key": "customer_portal",
        "name": "Customer Portal",
        "description": "Customers can view their orders and invoices online",
        "module": "sales",
        "is_premium": True,
    },
    {
        "key": "multi_currency",
        "name": "Multi-Currency",
        "description": "Create invoices and orders in multiple currencies",
        "module": "sales",
        "is_premium": True,
    },
    {
        "key": "custom_pricing",
        "name": "Customer-Specific Pricing",
        "description": "Set different prices for different customers",
        "module": "sales",
        "is_premium": False,
    },

    # ── HR ────────────────────────────────────────────────────────────────────
    {
        "key": "biometric_attendance",
        "name": "Biometric Attendance",
        "description": "Integrate with biometric devices for attendance",
        "module": "hr",
        "is_premium": True,
    },
    {
        "key": "employee_self_service",
        "name": "Employee Self-Service",
        "description": "Employees can apply for leaves and view payslips",
        "module": "hr",
        "is_premium": False,
    },

    # ── Finance ───────────────────────────────────────────────────────────────
    {
        "key": "bank_reconciliation",
        "name": "Bank Reconciliation",
        "description": "Match bank statements with ledger entries",
        "module": "finance",
        "is_premium": True,
    },
    {
        "key": "budget_tracking",
        "name": "Budget Tracking",
        "description": "Set monthly/annual budgets and track spending",
        "module": "finance",
        "is_premium": False,
    },

    # ── Manufacturing ─────────────────────────────────────────────────────────
    {
        "key": "production_scheduling",
        "name": "Production Scheduling",
        "description": "Calendar-based production planning and capacity management",
        "module": "manufacturing",
        "is_premium": True,
    },
    {
        "key": "subcontracting",
        "name": "Subcontracting",
        "description": "Send work to external vendors and track it",
        "module": "manufacturing",
        "is_premium": True,
    },

    # ── General ───────────────────────────────────────────────────────────────
    {
        "key": "multi_branch",
        "name": "Multi-Branch",
        "description": "Manage multiple locations/branches under one account",
        "module": "general",
        "is_premium": True,
    },
    {
        "key": "api_access",
        "name": "API Access",
        "description": "Access FlowERP data via REST API for integrations",
        "module": "general",
        "is_premium": True,
    },
    {
        "key": "custom_reports",
        "name": "Custom Reports",
        "description": "Build custom reports with drag-and-drop",
        "module": "general",
        "is_premium": True,
    },
    {
        "key": "whatsapp_notifications",
        "name": "WhatsApp Notifications",
        "description": "Send order confirmations and alerts via WhatsApp",
        "module": "general",
        "is_premium": False,
    },
]

# Quick lookup by key
FEATURE_MAP: dict[str, FeatureDef] = {f["key"]: f for f in ALL_FEATURES}


def get_feature(key: str) -> FeatureDef | None:
    return FEATURE_MAP.get(key)


def get_features_for_module(module: str) -> list[FeatureDef]:
    return [f for f in ALL_FEATURES if f["module"] == module or f["module"] == "general"]


def validate_feature(key: str) -> bool:
    return key in FEATURE_MAP
