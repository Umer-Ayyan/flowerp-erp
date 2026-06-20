"""
Industry-based Module Registry
Defines which modules are available per industry.
Each module key maps to a set of features/routes.
"""
from enum import Enum
from typing import Optional


class Industry(str, Enum):
    FREIGHT_FORWARDING = "freight_forwarding"
    ECOMMERCE = "ecommerce"
    MANUFACTURING = "manufacturing"
    RETAIL = "retail"
    RESTAURANT = "restaurant"
    GENERAL = "general"


# All available modules in the system
ALL_MODULES = [
    "dashboard",
    "inventory",
    "purchasing",
    "sales",
    "distribution",
    "finance",
    "hr",
    "reports",
    "settings",
    # Freight Forwarding specific
    "shipments",
    "containers",
    "customs",
    "fleet",
    "jobs",
    "quotations",
    "freight_invoices",
    # Manufacturing
    "manufacturing",
    "bom",
    "work_orders",
    "quality",
    # Restaurant
    "restaurant",
    # CRM
    "crm",
    # Assets
    "assets",
    # Services
    "services",
]

# Industry → default enabled modules mapping
INDUSTRY_MODULES: dict[str, list[str]] = {
    Industry.FREIGHT_FORWARDING: [
        "dashboard",
        "jobs",             # Job Orders — central dossier
        "shipments",        # Bookings, tracking, AWB/BL
        "containers",       # Container management
        "customs",          # Customs clearance, HS codes
        "fleet",            # Trucks, drivers, trips
        "quotations",       # Rate cards, customer quotes
        "freight_invoices", # Debit notes, invoicing
        "inventory",        # Warehousing / cargo storage
        "finance",          # Finance
        "hr",               # Staff
        "reports",
        "settings",
    ],
    Industry.ECOMMERCE: [
        "dashboard",
        "inventory",
        "sales",
        "purchasing",
        "distribution",
        "finance",
        "reports",
        "settings",
    ],
    Industry.MANUFACTURING: [
        "dashboard",
        "manufacturing",
        "inventory",
        "purchasing",
        "sales",
        "finance",
        "hr",
        "reports",
        "settings",
    ],
    Industry.RETAIL: [
        "dashboard",
        "inventory",
        "sales",
        "purchasing",
        "finance",
        "hr",
        "reports",
        "settings",
    ],
    Industry.RESTAURANT: [
        "dashboard",
        "restaurant",
        "inventory",
        "purchasing",
        "finance",
        "hr",
        "reports",
        "settings",
    ],
    Industry.GENERAL: [
        "dashboard",
        "inventory",
        "purchasing",
        "sales",
        "distribution",
        "finance",
        "hr",
        "reports",
        "settings",
    ],
}

# Human-readable industry labels
INDUSTRY_LABELS: dict[str, str] = {
    Industry.FREIGHT_FORWARDING: "Freight Forwarding",
    Industry.ECOMMERCE: "E-commerce",
    Industry.MANUFACTURING: "Manufacturing",
    Industry.RETAIL: "Retail / Wholesale",
    Industry.RESTAURANT: "Restaurant / F&B",
    Industry.GENERAL: "General / Other",
}


def get_modules_for_industry(industry: str) -> list[str]:
    """Return enabled modules for a given industry. Falls back to GENERAL."""
    return INDUSTRY_MODULES.get(industry, INDUSTRY_MODULES[Industry.GENERAL])


def validate_module(module_key: str) -> bool:
    return module_key in ALL_MODULES
