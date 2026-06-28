/**
 * Industry-based Module Registry (Frontend)
 * Must stay in sync with backend app/core/modules/registry.py
 */
import {
  LayoutDashboard, Package, ShoppingCart, Truck, DollarSign,
  Users, BarChart3, Settings, Boxes, ClipboardList, UserCheck,
  Wallet, Receipt, MapPin, Building2, ArrowLeftRight,
  Ship, FileText, Container, Briefcase, FileCheck, ScrollText,
  Factory, Layers, CheckSquare, Wrench, UtensilsCrossed, TableProperties, ChefHat,
  UserSquare2, Landmark, HeadphonesIcon, TrendingUp,
  Monitor, Stethoscope, GraduationCap, Bell, Globe, Barcode, Shield, Upload, Tag,
  CreditCard, Pill, FlaskConical, Thermometer, ShieldAlert, CheckCircle2,
  Car, Home, Grid2X2, Scale, BookOpen,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavChild {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavItem {
  moduleKey: string;
  label: string;
  href: string;
  icon: LucideIcon;
  children?: NavChild[];
}

export type Industry =
  | "freight_forwarding"
  | "ecommerce"
  | "manufacturing"
  | "textile"
  | "pharmaceutical"
  | "food_beverage"
  | "steel"
  | "trading"
  | "real_estate"
  | "services_industry"
  | "automotive"
  | "chemical"
  | "retail"
  | "restaurant"
  | "rice"
  | "paint"
  | "indenting"
  | "hospital"
  | "school"
  | "general";

export const INDUSTRY_LABELS: Record<Industry, string> = {
  freight_forwarding: "Freight Forwarding / Logistics",
  ecommerce:          "E-commerce / Online Retail",
  manufacturing:      "Manufacturing (General)",
  textile:            "Textile & Garments",
  pharmaceutical:     "Pharmaceutical",
  food_beverage:      "Food & Beverage",
  steel:              "Steel / Metal Industry",
  trading:            "Trading / Import-Export",
  real_estate:        "Real Estate & Construction",
  services_industry:  "Services / IT / Consulting",
  automotive:         "Automotive",
  chemical:           "Chemical Industry",
  retail:             "Retail / Wholesale",
  restaurant:         "Restaurant / F&B",
  rice:               "Rice / Commodity Trading",
  paint:              "Paint & Coatings",
  indenting:          "Indenting / Commission Agent",
  hospital:           "Hospital & Healthcare",
  school:             "School & Education",
  general:            "General / Other",
};

export const INDUSTRY_ICONS: Record<Industry, string> = {
  freight_forwarding: "🚢",
  ecommerce:          "🛒",
  manufacturing:      "🏭",
  textile:            "🧵",
  pharmaceutical:     "💊",
  food_beverage:      "🍔",
  steel:              "⚙️",
  trading:            "📦",
  real_estate:        "🏗️",
  services_industry:  "💼",
  automotive:         "🚗",
  chemical:           "🧪",
  retail:             "🏪",
  restaurant:         "🍽️",
  rice:               "🌾",
  paint:              "🎨",
  indenting:          "📋",
  hospital:           "🏥",
  school:             "🎓",
  general:            "🏢",
};

export const INDUSTRY_DESCRIPTIONS: Record<Industry, string> = {
  freight_forwarding: "Air, sea & land freight, customs clearance, fleet management",
  ecommerce:          "Products, orders, inventory, returns & delivery tracking",
  manufacturing:      "Production, BOM, quality control & procurement",
  textile:            "Fabric/yarn inventory, weaving orders, finishing & dispatch",
  pharmaceutical:     "Batch tracking, expiry mgmt, regulatory compliance, QC",
  food_beverage:      "Production, recipe management, restaurant POS, distribution",
  steel:              "Raw material, production orders, weight-based billing, dispatch",
  trading:            "Multi-supplier sourcing, import costing, B2B sales, distribution",
  real_estate:        "Project tracking, contractor management, asset portfolio, CRM",
  services_industry:  "Job cards, AMC contracts, technician dispatch, client billing",
  automotive:         "Parts inventory, service jobs, assembly orders, warranty tracking",
  chemical:           "Formula management, safety compliance, batch production, distribution",
  retail:             "POS, inventory, suppliers, CRM & finance",
  restaurant:         "Menu, kitchen display, orders & suppliers",
  rice:               "Paddy procurement, milling, grade-wise stock, commodity sales & dispatch",
  paint:              "Formula/recipe management, batch production, QC, raw material costing",
  indenting:          "Principal management, indent orders, commission tracking, buyer/seller billing",
  hospital:           "OPD, IPD, patient records, pharmacy, lab, billing, doctor scheduling",
  school:             "Student records, fee management, attendance, timetable, exam results",
  general:            "Full suite — all modules for any business type",
};

/** All possible nav items — keyed by moduleKey */
export const MODULE_NAV: Record<string, NavItem> = {
  dashboard: {
    moduleKey: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },

  // ── Freight Forwarding ───────────────────────────────────
  shipments: {
    moduleKey: "shipments",
    label: "Shipments",
    href: "/shipments",
    icon: Ship,
    children: [
      { label: "All Shipments",   href: "/shipments",              icon: Ship },
      { label: "New Booking",     href: "/shipments/new",          icon: ClipboardList },
      { label: "Tracking",        href: "/shipments/tracking",     icon: MapPin },
    ],
  },
  customs: {
    moduleKey: "customs",
    label: "Customs",
    href: "/customs",
    icon: FileText,
    children: [
      { label: "Declarations",    href: "/customs/declarations",   icon: FileText },
      { label: "HS Code Lookup",  href: "/customs/hs-codes",       icon: ClipboardList },
      { label: "Documents",       href: "/customs/documents",      icon: Receipt },
    ],
  },
  fleet: {
    moduleKey: "fleet",
    label: "Fleet",
    href: "/fleet",
    icon: Container,
    children: [
      { label: "Vehicles",        href: "/fleet/vehicles",         icon: Truck },
      { label: "Drivers",         href: "/fleet/drivers",          icon: UserCheck },
      { label: "Trips",           href: "/fleet/trips",            icon: MapPin },
      { label: "Maintenance",     href: "/fleet/maintenance",      icon: ClipboardList },
    ],
  },

  jobs: {
    moduleKey: "jobs",
    label: "Job Orders",
    href: "/jobs",
    icon: Briefcase,
    children: [
      { label: "All Jobs",       href: "/jobs",          icon: Briefcase },
      { label: "New Job",        href: "/jobs/new",      icon: ClipboardList },
    ],
  },
  containers: {
    moduleKey: "containers",
    label: "Containers",
    href: "/containers",
    icon: Container,
    children: [
      { label: "All Containers", href: "/containers",    icon: Container },
    ],
  },
  quotations: {
    moduleKey: "quotations",
    label: "Quotations",
    href: "/quotations",
    icon: FileCheck,
    children: [
      { label: "Quotes",         href: "/quotations",            icon: FileCheck },
      { label: "Rate Cards",     href: "/quotations/rate-cards", icon: ScrollText },
    ],
  },
  freight_invoices: {
    moduleKey: "freight_invoices",
    label: "Freight Invoices",
    href: "/freight-invoices",
    icon: Receipt,
    children: [
      { label: "All Invoices",   href: "/freight-invoices",      icon: Receipt },
    ],
  },

  // ── Standard Modules ─────────────────────────────────────
  inventory: {
    moduleKey: "inventory",
    label: "Inventory",
    href: "/inventory",
    icon: Boxes,
    children: [
      { label: "Products",        href: "/inventory/products",     icon: Package },
      { label: "Warehouses",      href: "/inventory/warehouses",   icon: Building2 },
      { label: "Stock Levels",    href: "/inventory/stock",        icon: ClipboardList },
      { label: "Adjustments",     href: "/inventory/adjustments",  icon: ClipboardList },
      { label: "Transfers",       href: "/inventory/transfers",    icon: ArrowLeftRight },
      { label: "Barcodes",        href: "/inventory/barcodes",     icon: Barcode },
      { label: "Order Picking",   href: "/inventory/picking",      icon: CheckSquare },
    ],
  },
  purchasing: {
    moduleKey: "purchasing",
    label: "Purchasing",
    href: "/purchasing",
    icon: Receipt,
    children: [
      { label: "Purchase Orders", href: "/purchasing/purchase-orders", icon: ClipboardList },
      { label: "Goods Receipts",  href: "/purchasing/grn",             icon: Package },
      { label: "Vendors",         href: "/purchasing/vendors",         icon: Users },
      { label: "Vendor Ledger",   href: "/purchasing/vendors",         icon: Scale },
    ],
  },
  sales: {
    moduleKey: "sales",
    label: "Sales",
    href: "/sales",
    icon: ShoppingCart,
    children: [
      { label: "Orders",          href: "/sales/orders",           icon: ShoppingCart },
      { label: "Quotations",      href: "/sales/quotations",       icon: FileCheck },
      { label: "Invoices",        href: "/sales/invoices",         icon: Receipt },
      { label: "Customers",       href: "/sales/customers",        icon: Users },
      { label: "Customer Ledger", href: "/sales/customers",        icon: BookOpen },
      { label: "Price Lists",     href: "/sales/pricelists",       icon: Wallet },
    ],
  },
  distribution: {
    moduleKey: "distribution",
    label: "Distribution",
    href: "/distribution",
    icon: Truck,
    children: [
      { label: "Routes",          href: "/distribution/routes",    icon: MapPin },
      { label: "Deliveries",      href: "/distribution/deliveries",icon: Truck },
    ],
  },
  finance: {
    moduleKey: "finance",
    label: "Finance",
    href: "/finance",
    icon: DollarSign,
    children: [
      { label: "Chart of Accounts", href: "/finance/accounts",    icon: Wallet },
      { label: "Journal Entries",   href: "/finance/journal",     icon: ClipboardList },
      { label: "Payments",          href: "/finance/payments",    icon: DollarSign },
      { label: "Expenses",          href: "/finance/expenses",    icon: Receipt },
    ],
  },
  hr: {
    moduleKey: "hr",
    label: "HR",
    href: "/hr",
    icon: Users,
    children: [
      { label: "Employees",       href: "/hr/employees",           icon: Users },
      { label: "Attendance",      href: "/hr/attendance",          icon: UserCheck },
      { label: "Leaves",          href: "/hr/leaves",              icon: ClipboardList },
      { label: "Payroll",         href: "/hr/payroll",             icon: Wallet },
    ],
  },
  // ── Restaurant ───────────────────────────────────────────
  restaurant: {
    moduleKey: "restaurant",
    label: "Restaurant",
    href: "/restaurant",
    icon: UtensilsCrossed,
    children: [
      { label: "Dashboard",        href: "/restaurant",          icon: LayoutDashboard },
      { label: "Menu",             href: "/restaurant/menu",     icon: UtensilsCrossed },
      { label: "Tables",           href: "/restaurant/tables",   icon: TableProperties },
      { label: "Orders / POS",     href: "/restaurant/orders",   icon: ClipboardList },
      { label: "Kitchen Display",  href: "/restaurant/kitchen",   icon: ChefHat },
      { label: "Reports",          href: "/restaurant/reports",   icon: BarChart3 },
      { label: "Printer Settings", href: "/restaurant/settings",  icon: Wrench },
    ],
  },

  // ── Manufacturing ────────────────────────────────────────
  manufacturing: {
    moduleKey: "manufacturing",
    label: "Manufacturing",
    href: "/manufacturing",
    icon: Factory,
    children: [
      { label: "Dashboard",     href: "/manufacturing",              icon: Factory },
      { label: "Bill of Materials", href: "/manufacturing/bom",        icon: Layers },
      { label: "Work Orders",      href: "/manufacturing/work-orders", icon: ClipboardList },
      { label: "Quality Control",  href: "/manufacturing/quality",     icon: CheckSquare },
      { label: "Machines",         href: "/manufacturing/machines",    icon: Wrench },
      { label: "Reports",          href: "/manufacturing/reports",     icon: BarChart3 },
    ],
  },

  reports: {
    moduleKey: "reports",
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    children: [
      { label: "Profit & Loss",     href: "/reports",                   icon: TrendingUp },
      { label: "Balance Sheet",     href: "/reports/balance-sheet",     icon: Scale },
      { label: "AR Aging",          href: "/reports/ar-aging",          icon: Users },
      { label: "Stock Valuation",   href: "/reports/stock-valuation",   icon: Package },
    ],
  },
  settings: {
    moduleKey: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    children: [
      { label: "General",             href: "/settings",                        icon: Settings },
      { label: "Currency",            href: "/settings/currency",               icon: Globe },
      { label: "Data Import",         href: "/settings/import",                 icon: Upload },
      { label: "Audit Log",           href: "/settings/audit-log",              icon: Shield },
      { label: "Billing & Plans",     href: "/settings/billing",                icon: CreditCard },
      { label: "Payment Requests",    href: "/settings/payment-requests",       icon: Receipt },
    ],
  },
  crm: {
    moduleKey: "crm",
    label: "CRM",
    href: "/crm",
    icon: UserSquare2,
    children: [
      { label: "Dashboard",   href: "/crm",              icon: LayoutDashboard },
      { label: "Pipeline",    href: "/crm/pipeline",     icon: Layers },
      { label: "Leads",       href: "/crm/leads",        icon: ClipboardList },
      { label: "Contacts",    href: "/crm/contacts",     icon: Users },
      { label: "Companies",   href: "/crm/companies",    icon: Building2 },
      { label: "Activities",  href: "/crm/activities",   icon: CheckSquare },
      { label: "Reports",     href: "/crm/reports",      icon: BarChart3 },
    ],
  },
  assets: {
    moduleKey: "assets",
    label: "Assets",
    href: "/assets",
    icon: Landmark,
    children: [
      { label: "Dashboard",    href: "/assets",                icon: LayoutDashboard },
      { label: "Asset Register", href: "/assets/register",    icon: Package },
      { label: "Categories",   href: "/assets/categories",    icon: Boxes },
      { label: "Depreciation", href: "/assets/depreciation",  icon: DollarSign },
      { label: "Maintenance",  href: "/assets/maintenance",   icon: Wrench },
      { label: "Reports",      href: "/assets/reports",       icon: BarChart3 },
    ],
  },
  indenting: {
    moduleKey: "indenting",
    label: "Indenting",
    href: "/indenting",
    icon: FileCheck,
    children: [
      { label: "Dashboard",   href: "/indenting",              icon: LayoutDashboard },
      { label: "Indent Orders", href: "/indenting/orders",     icon: ClipboardList },
      { label: "Principals",  href: "/indenting/principals",   icon: Building2 },
      { label: "Commission",  href: "/indenting/commission",   icon: DollarSign },
    ],
  },
  // ── POS ─────────────────────────────────────────────────
  pos: {
    moduleKey: "pos",
    label: "POS",
    href: "/pos",
    icon: Monitor,
    children: [
      { label: "POS Terminal",  href: "/pos",              icon: Monitor },
      { label: "Sessions",      href: "/pos/sessions",     icon: ClipboardList },
      { label: "Customers",     href: "/pos/customers",    icon: Users },
      { label: "Discounts",     href: "/pos/discounts",    icon: Tag },
      { label: "Reports",       href: "/pos/reports",      icon: BarChart3 },
    ],
  },

  // ── Hospital ─────────────────────────────────────────────
  hospital: {
    moduleKey: "hospital",
    label: "Hospital",
    href: "/hospital",
    icon: Stethoscope,
    children: [
      { label: "Dashboard",       href: "/hospital",                    icon: LayoutDashboard },
      { label: "Patients",        href: "/hospital/patients",           icon: Users },
      { label: "Doctors",         href: "/hospital/doctors",            icon: UserCheck },
      { label: "Appointments",    href: "/hospital/appointments",       icon: ClipboardList },
      { label: "OPD",             href: "/hospital/opd",                icon: ClipboardList },
      { label: "IPD / Admissions",href: "/hospital/ipd",                icon: Building2 },
      { label: "Wards & Beds",    href: "/hospital/wards",              icon: Building2 },
      { label: "Laboratory",      href: "/hospital/lab",                icon: CheckSquare },
      { label: "Pharmacy",        href: "/hospital/pharmacy",           icon: Package },
      { label: "Prescriptions",   href: "/hospital/prescriptions",      icon: ScrollText },
      { label: "Billing",         href: "/hospital/billing",            icon: Receipt },
      { label: "Vitals",          href: "/hospital/vitals",             icon: Monitor },
      { label: "OT Schedule",     href: "/hospital/ot",                 icon: Layers },
      { label: "Doctor Payroll",  href: "/hospital/doctor-payroll",     icon: Wallet },
    ],
  },

  // ── School ───────────────────────────────────────────────
  school: {
    moduleKey: "school",
    label: "School",
    href: "/school",
    icon: GraduationCap,
    children: [
      { label: "Dashboard",       href: "/school",                icon: LayoutDashboard },
      { label: "Students",        href: "/school/students",       icon: Users },
      { label: "Fee Collection",  href: "/school/fees",           icon: Wallet },
      { label: "Attendance",      href: "/school/attendance",     icon: UserCheck },
      { label: "Teachers",        href: "/school/teachers",       icon: UserCheck },
      { label: "Payroll",         href: "/school/payroll",        icon: DollarSign },
      { label: "Timetable",       href: "/school/timetable",      icon: ClipboardList },
      { label: "Exams",           href: "/school/exams",          icon: CheckSquare },
      { label: "Fee Voucher",     href: "/school/voucher-template", icon: FileText },
    ],
  },

  // ── Textile ──────────────────────────────────────────────
  textile: {
    moduleKey: "textile",
    label: "Textile",
    href: "/textile",
    icon: Layers,
    children: [
      { label: "Dashboard",         href: "/textile",                 icon: LayoutDashboard },
      { label: "Yarn Lots",         href: "/textile/yarn",            icon: Package },
      { label: "Production Orders", href: "/textile/orders",          icon: ClipboardList },
      { label: "Dyeing",            href: "/textile/dyeing",          icon: Boxes },
      { label: "Finishing",         href: "/textile/finishing",       icon: Layers },
      { label: "Machines",          href: "/textile/machines",        icon: Settings },
      { label: "Fabric Stock",      href: "/textile/fabric-stock",    icon: Boxes },
    ],
  },

  // ── Pharmaceutical ───────────────────────────────────────
  pharma: {
    moduleKey: "pharma",
    label: "Pharmaceutical",
    href: "/pharma",
    icon: Pill,
    children: [
      { label: "Dashboard",          href: "/pharma",              icon: LayoutDashboard },
      { label: "Batch / Lot Tracking", href: "/pharma/batches",   icon: Package },
      { label: "Drug Formulas",      href: "/pharma/formulas",     icon: FlaskConical },
      { label: "Quality Control",    href: "/pharma/quality",      icon: CheckCircle2 },
      { label: "Recalls",            href: "/pharma/recalls",      icon: ShieldAlert },
      { label: "Cold Chain",         href: "/pharma/cold-chain",   icon: Thermometer },
    ],
  },

  // ── Automotive Workshop ──────────────────────────────────
  automotive: {
    moduleKey: "automotive",
    label: "Automotive",
    href: "/automotive",
    icon: Car,
    children: [
      { label: "Dashboard",    href: "/automotive",             icon: LayoutDashboard },
      { label: "Job Cards",    href: "/automotive/job-cards",   icon: ClipboardList },
      { label: "Vehicles",     href: "/automotive/vehicles",    icon: Car },
      { label: "Spare Parts",  href: "/automotive/spare-parts", icon: Package },
    ],
  },

  // ── Steel Trading ────────────────────────────────────────
  steel: {
    moduleKey: "steel",
    label: "Steel Trading",
    href: "/steel",
    icon: Layers,
    children: [
      { label: "Dashboard", href: "/steel",          icon: LayoutDashboard },
      { label: "Products",  href: "/steel/products", icon: Package },
      { label: "Orders",    href: "/steel/orders",   icon: ShoppingCart },
    ],
  },

  // ── Real Estate ──────────────────────────────────────────
  real_estate: {
    moduleKey: "real_estate",
    label: "Real Estate",
    href: "/real-estate",
    icon: Home,
    children: [
      { label: "Dashboard",   href: "/real-estate",              icon: LayoutDashboard },
      { label: "Properties",  href: "/real-estate/properties",   icon: Building2 },
      { label: "Units",       href: "/real-estate/units",        icon: Grid2X2 },
      { label: "Bookings",    href: "/real-estate/bookings",     icon: FileText },
    ],
  },

  // ── Rice Mill ────────────────────────────────────────────
  rice: {
    moduleKey: "rice",
    label: "Rice Mill",
    href: "/rice",
    icon: LayoutDashboard,
    children: [
      { label: "Dashboard",   href: "/rice",              icon: LayoutDashboard },
      { label: "Paddy Lots",  href: "/rice/paddy-lots",   icon: Layers },
      { label: "Milling",     href: "/rice/milling",      icon: Factory },
      { label: "Stock",       href: "/rice/stock",        icon: Package },
      { label: "Orders",      href: "/rice/orders",       icon: ShoppingCart },
    ],
  },

  // ── Chemical / Paint ─────────────────────────────────────
  chemical: {
    moduleKey: "chemical",
    label: "Chemical / Paint",
    href: "/chemical",
    icon: FlaskConical,
    children: [
      { label: "Dashboard",      href: "/chemical",               icon: LayoutDashboard },
      { label: "Products",       href: "/chemical/products",      icon: FlaskConical },
      { label: "Production",     href: "/chemical/production",    icon: Factory },
      { label: "Orders",         href: "/chemical/orders",        icon: ShoppingCart },
      { label: "Raw Materials",  href: "/chemical/raw-materials", icon: Package },
    ],
  },

  // ── Trading / Import-Export ───────────────────────────────
  trading: {
    moduleKey: "trading",
    label: "Trading",
    href: "/trading",
    icon: Briefcase,
    children: [
      { label: "Dashboard", href: "/trading",          icon: LayoutDashboard },
      { label: "Deals",     href: "/trading/deals",    icon: Briefcase },
      { label: "Payments",  href: "/trading/payments", icon: DollarSign },
      { label: "Prices",    href: "/trading/prices",   icon: TrendingUp },
    ],
  },

  // ── Notifications ────────────────────────────────────────
  notifications: {
    moduleKey: "notifications",
    label: "Notifications",
    href: "/notifications",
    icon: Bell,
  },

  bi: {
    moduleKey: "bi",
    label: "Business Intelligence",
    href: "/bi",
    icon: TrendingUp,
  },
  services: {
    moduleKey: "services",
    label: "Services",
    href: "/services",
    icon: HeadphonesIcon,
    children: [
      { label: "Dashboard",   href: "/services",              icon: LayoutDashboard },
      { label: "Job Cards",   href: "/services/job-cards",    icon: ClipboardList },
      { label: "Contracts",   href: "/services/contracts",    icon: FileText },
      { label: "Reports",     href: "/services/reports",      icon: BarChart3 },
    ],
  },
};

/**
 * Returns ordered nav items for the given enabled modules list.
 * Always includes dashboard + settings.
 */
export function getNavForModules(enabledModules: string[]): NavItem[] {
  const moduleSet = new Set(enabledModules);
  // Ensure dashboard & settings always shown
  moduleSet.add("dashboard");
  moduleSet.add("settings");

  // Preserve a sensible display order
  const ORDER = [
    "dashboard",
    "pos",
    "jobs", "shipments", "containers", "customs", "fleet",
    "quotations", "freight_invoices",
    "restaurant",
    "manufacturing",
    "indenting",
    "hospital",
    "school",
    "textile",
    "rice",
    "chemical",
    "trading",
    "crm",
    "inventory", "purchasing", "sales",
    "distribution", "finance", "hr",
    "assets", "services",
    "notifications",
    "bi", "reports", "settings",
  ];

  return ORDER
    .filter((key) => moduleSet.has(key) && MODULE_NAV[key])
    .map((key) => MODULE_NAV[key]);
}

/** Industry presets — must match backend registry.py */
const _CORE = ["dashboard", "inventory", "purchasing", "sales", "finance", "hr", "bi", "reports", "settings"];

export const INDUSTRY_MODULES: Record<Industry, string[]> = {
  freight_forwarding: ["dashboard", "jobs", "shipments", "containers", "customs", "fleet", "quotations", "freight_invoices", "inventory", "finance", "hr", "crm", "bi", "reports", "settings"],
  ecommerce:          [..._CORE, "distribution", "crm", "assets", "services"],
  manufacturing:      [..._CORE, "manufacturing", "crm", "assets"],
  textile:            [..._CORE, "textile", "crm", "assets"],
  pharmaceutical:     [..._CORE, "pharma", "crm", "assets"],
  food_beverage:      [..._CORE, "restaurant", "manufacturing", "distribution", "crm"],
  steel:              [..._CORE, "steel", "crm"],
  trading:            ["dashboard", "trading", "crm", "finance", "bi", "reports", "settings"],
  real_estate:        [..._CORE, "real_estate", "crm"],
  services_industry:  [..._CORE, "crm", "services", "assets"],
  automotive:         [..._CORE, "automotive", "crm"],
  chemical:           ["dashboard", "chemical", "inventory", "finance", "hr", "bi", "reports", "settings"],
  retail:             [..._CORE, "distribution", "crm"],
  restaurant:         ["dashboard", "restaurant", "inventory", "purchasing", "finance", "hr", "bi", "reports", "settings"],
  rice:               ["dashboard", "rice", "finance", "hr", "bi", "reports", "settings"],
  paint:              [..._CORE, "manufacturing", "crm", "assets", "distribution", "services"],
  indenting:          ["dashboard", "indenting", "purchasing", "sales", "finance", "hr", "crm", "bi", "reports", "settings"],
  hospital:           ["dashboard", "hospital", "inventory", "purchasing", "finance", "hr", "bi", "reports", "settings"],
  school:             ["dashboard", "school", "finance", "hr", "bi", "reports", "settings"],
  general:            [..._CORE, "distribution", "crm", "assets", "services", "pos", "notifications"],
};
