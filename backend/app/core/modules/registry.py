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
    "customs",
    "fleet",
    # Future modules
    # "crm", "pos", "production", "quality"
]

# Industry → default enabled modules mapping
INDUSTRY_MODULES: dict[str, list[str]] = {
    Industry.FREIGHT_FORWARDING: [
        "dashboard",
        "shipments",    # Core FF: bookings, tracking, AWB/BL
        "customs",      # Customs clearance, HS codes, manifests
        "fleet",        # Trucks, containers, drivers
        "inventory",    # Warehousing / cargo storage
        "finance",      # Invoicing, freight charges
        "hr",           # Drivers, staff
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
