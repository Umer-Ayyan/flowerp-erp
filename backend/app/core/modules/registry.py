"""
Industry-based Module Registry
Defines which modules are available per industry.
Each module key maps to a set of features/routes.
"""
from enum import Enum
from typing import Optional


class Industry(str, Enum):
    # Original
    FREIGHT_FORWARDING = "freight_forwarding"
    ECOMMERCE = "ecommerce"
    MANUFACTURING = "manufacturing"
    RETAIL = "retail"
    RESTAURANT = "restaurant"
    GENERAL = "general"
    # New industries
    TEXTILE = "textile"
    PHARMACEUTICAL = "pharmaceutical"
    FOOD_BEVERAGE = "food_beverage"
    STEEL = "steel"
    TRADING = "trading"
    REAL_ESTATE = "real_estate"
    SERVICES = "services_industry"
    AUTOMOTIVE = "automotive"
    CHEMICAL = "chemical"
    RICE = "rice"
    PAINT = "paint"
    INDENTING = "indenting"


# All available modules in the system
ALL_MODULES = [
    "dashboard",
    "inventory",
    "purchasing",
    "sales",
    "distribution",
    "finance",
    "hr",
    "bi",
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
    # Indenting
    "indenting",
]

# ── Core modules every industry gets ──────────────────────────────────────────
_CORE = ["dashboard", "inventory", "purchasing", "sales", "finance", "hr", "bi", "reports", "settings"]
_CORE_CRM = _CORE + ["crm"]
_CORE_ASSETS = _CORE + ["assets"]
_CORE_FULL = _CORE + ["crm", "assets", "distribution"]

# Industry → default enabled modules mapping
INDUSTRY_MODULES: dict[str, list[str]] = {
    # ── Freight / Logistics ────────────────────────────────────────────────
    Industry.FREIGHT_FORWARDING: [
        "dashboard", "jobs", "shipments", "containers", "customs", "fleet",
        "quotations", "freight_invoices", "inventory", "finance", "hr",
        "crm", "bi", "reports", "settings",
    ],

    # ── E-commerce ────────────────────────────────────────────────────────
    Industry.ECOMMERCE: _CORE_FULL + ["services"],

    # ── Manufacturing (General) ───────────────────────────────────────────
    Industry.MANUFACTURING: _CORE + ["manufacturing", "crm", "assets", "bi"],

    # ── Textile Industry ──────────────────────────────────────────────────
    Industry.TEXTILE: _CORE + ["manufacturing", "crm", "assets", "distribution"],

    # ── Pharmaceutical ────────────────────────────────────────────────────
    Industry.PHARMACEUTICAL: _CORE + ["manufacturing", "crm", "assets", "distribution", "services"],

    # ── Food & Beverage ───────────────────────────────────────────────────
    Industry.FOOD_BEVERAGE: _CORE + ["restaurant", "manufacturing", "distribution", "crm"],

    # ── Steel / Metal ─────────────────────────────────────────────────────
    Industry.STEEL: _CORE + ["manufacturing", "crm", "assets", "distribution"],

    # ── Trading / Import-Export ───────────────────────────────────────────
    Industry.TRADING: _CORE_FULL,

    # ── Real Estate / Construction ────────────────────────────────────────
    Industry.REAL_ESTATE: _CORE + ["crm", "assets", "services", "hr"],

    # ── Services Industry ─────────────────────────────────────────────────
    Industry.SERVICES: _CORE + ["crm", "services", "assets", "hr"],

    # ── Automotive ────────────────────────────────────────────────────────
    Industry.AUTOMOTIVE: _CORE + ["manufacturing", "services", "crm", "assets"],

    # ── Chemical ──────────────────────────────────────────────────────────
    Industry.CHEMICAL: _CORE + ["manufacturing", "crm", "assets", "distribution"],

    # ── Retail / Wholesale ────────────────────────────────────────────────
    Industry.RETAIL: _CORE + ["distribution", "crm"],

    # ── Restaurant / F&B ─────────────────────────────────────────────────
    Industry.RESTAURANT: ["dashboard", "restaurant", "inventory", "purchasing", "finance", "hr", "bi", "reports", "settings"],

    # ── Rice / Commodity ──────────────────────────────────────────────────
    Industry.RICE: _CORE + ["manufacturing", "crm", "assets", "distribution"],

    # ── Paint / Coatings ──────────────────────────────────────────────────
    Industry.PAINT: _CORE + ["manufacturing", "crm", "assets", "distribution", "services"],

    # ── Indenting / Commission Agent ──────────────────────────────────────
    Industry.INDENTING: ["dashboard", "indenting", "purchasing", "sales", "finance", "hr", "crm", "bi", "reports", "settings"],

    # ── General / Other ───────────────────────────────────────────────────
    Industry.GENERAL: _CORE_FULL + ["services", "crm", "assets"],
}

# Human-readable industry labels
INDUSTRY_LABELS: dict[str, str] = {
    Industry.FREIGHT_FORWARDING: "Freight Forwarding / Logistics",
    Industry.ECOMMERCE:          "E-commerce / Online Retail",
    Industry.MANUFACTURING:      "Manufacturing (General)",
    Industry.TEXTILE:            "Textile & Garments",
    Industry.PHARMACEUTICAL:     "Pharmaceutical",
    Industry.FOOD_BEVERAGE:      "Food & Beverage",
    Industry.STEEL:              "Steel / Metal Industry",
    Industry.TRADING:            "Trading / Import-Export",
    Industry.REAL_ESTATE:        "Real Estate & Construction",
    Industry.SERVICES:           "Services / IT / Consulting",
    Industry.AUTOMOTIVE:         "Automotive",
    Industry.CHEMICAL:           "Chemical Industry",
    Industry.RETAIL:             "Retail / Wholesale",
    Industry.RESTAURANT:         "Restaurant / F&B",
    Industry.RICE:               "Rice / Commodity Trading",
    Industry.PAINT:              "Paint & Coatings",
    Industry.INDENTING:          "Indenting / Commission Agent",
    Industry.GENERAL:            "General / Other",
}

# Industry descriptions (shown on onboarding)
INDUSTRY_DESCRIPTIONS: dict[str, str] = {
    Industry.FREIGHT_FORWARDING: "Shipment tracking, customs clearance, fleet management, job orders",
    Industry.ECOMMERCE:          "Online orders, warehouse, returns, delivery tracking",
    Industry.MANUFACTURING:      "Bill of materials, work orders, quality control, machines",
    Industry.TEXTILE:            "Fabric/yarn inventory, weaving orders, finishing, dispatch",
    Industry.PHARMACEUTICAL:     "Batch tracking, expiry management, regulatory compliance, QC",
    Industry.FOOD_BEVERAGE:      "Production, recipe management, restaurant POS, distribution",
    Industry.STEEL:              "Raw material, production orders, weight-based billing, dispatch",
    Industry.TRADING:            "Multi-supplier sourcing, import costing, B2B sales, distribution",
    Industry.REAL_ESTATE:        "Project tracking, contractor management, asset portfolio, CRM",
    Industry.SERVICES:           "Job cards, AMC contracts, technician dispatch, client billing",
    Industry.AUTOMOTIVE:         "Parts inventory, service jobs, assembly orders, warranty tracking",
    Industry.CHEMICAL:           "Formula management, safety compliance, batch production, distribution",
    Industry.RETAIL:             "POS sales, multi-branch stock, customer loyalty, supplier orders",
    Industry.RESTAURANT:         "Menu, table management, kitchen display, receipts, daily reports",
    Industry.RICE:               "Paddy procurement, milling, grade-wise stock, commodity sales & dispatch",
    Industry.PAINT:              "Formula/recipe management, batch production, QC, raw material costing",
    Industry.INDENTING:          "Principal management, indent orders, commission tracking, buyer/seller billing",
    Industry.GENERAL:            "Full suite — all modules available for any business type",
}


def get_modules_for_industry(industry: str) -> list[str]:
    """Return enabled modules for a given industry. Falls back to GENERAL."""
    return INDUSTRY_MODULES.get(industry, INDUSTRY_MODULES[Industry.GENERAL])


def get_industry_info(industry: str) -> dict:
    return {
        "key": industry,
        "label": INDUSTRY_LABELS.get(industry, industry),
        "description": INDUSTRY_DESCRIPTIONS.get(industry, ""),
        "modules": get_modules_for_industry(industry),
    }


def validate_module(module_key: str) -> bool:
    return module_key in ALL_MODULES


def list_industries() -> list[dict]:
    return [get_industry_info(i.value) for i in Industry]
