// SEO + content data for each core FlowERP module.
// Powers /modules/[slug] pages linked from the navbar Products mega-menu.

export interface ModuleContent {
  slug: string;
  name: string;
  tagline: string;
  heroTitle: string;
  heroDesc: string;
  metaTitle: string;
  metaDesc: string;
  keywords: string[];
  capabilities: { title: string; desc: string }[];
  workflow: { step: string; title: string; desc: string }[];
  benefits: string[];
  faqs: { q: string; a: string }[];
  relatedIndustries: { name: string; slug: string }[];
}

export const MODULE_SEO: Record<string, ModuleContent> = {
  sales: {
    slug: "sales",
    name: "Sales & Orders",
    tagline: "Quote to cash, without the chaos",
    heroTitle: "Sales & Order Management Software for Pakistani Businesses",
    heroDesc:
      "Run your entire sales cycle — quotation, order, approval, dispatch and invoice — in one connected flow with a complete audit trail. Built for Pakistani SMEs.",
    metaTitle: "Sales & Order Management Software Pakistan | FlowERP",
    metaDesc:
      "Manage quotations, sales orders, approvals, dispatch and invoicing in one system. Multi-level approvals, credit limits, PKR pricing. Free 14-day trial.",
    keywords: [
      "sales order management software Pakistan",
      "quotation software Pakistan",
      "invoicing software Pakistan",
      "order to invoice ERP",
      "sales approval workflow software",
    ],
    capabilities: [
      { title: "Quotations", desc: "Create branded quotes, convert to orders in one click, track win/loss." },
      { title: "Order Workflow", desc: "Draft → Confirm → Approve → Dispatch → Invoice with a full audit trail." },
      { title: "Multi-level Approvals", desc: "Set approval rules by amount, customer, or discount. Nothing ships unapproved." },
      { title: "Credit Limits", desc: "Enforce per-customer credit limits and block over-limit orders automatically." },
      { title: "Price Lists", desc: "Customer-specific pricing, bulk discounts and promotional rates." },
      { title: "Dispatch & Invoicing", desc: "Generate challans and invoices from the order — no double entry." },
    ],
    workflow: [
      { step: "01", title: "Create Quotation", desc: "Build a quote with products, pricing and terms; send as PDF." },
      { step: "02", title: "Confirm & Approve", desc: "Convert to an order; route through your approval rules." },
      { step: "03", title: "Dispatch", desc: "Reserve stock, generate the challan, hand off to distribution." },
      { step: "04", title: "Invoice & Collect", desc: "Auto-generate the invoice and track payment against it." },
    ],
    benefits: [
      "No more lost orders in WhatsApp and Excel",
      "Every order approved before it ships",
      "One click from order to invoice",
      "Real-time visibility of the whole pipeline",
    ],
    faqs: [
      { q: "Can I set approval limits per user?", a: "Yes. Configure approval rules by amount, discount percentage, customer or user role — orders above the limit are held until approved." },
      { q: "Does it enforce customer credit limits?", a: "Yes. Set a credit limit per customer; FlowERP blocks or flags orders that would exceed it." },
      { q: "Can I convert a quotation directly to an invoice?", a: "Yes. A quotation converts to a sales order and then to an invoice with no re-entry — the data flows through the whole cycle." },
    ],
    relatedIndustries: [
      { name: "Trading", slug: "trading" },
      { name: "Distribution", slug: "retail" },
      { name: "Manufacturing", slug: "manufacturing" },
    ],
  },
  inventory: {
    slug: "inventory",
    name: "Inventory Control",
    tagline: "Know exactly what you have, everywhere",
    heroTitle: "Inventory Management Software for Multi-Warehouse Businesses",
    heroDesc:
      "Track real-time stock across every warehouse — reservations, transfers, adjustments and reorder alerts. No more stockouts or Excel guesswork.",
    metaTitle: "Inventory Management Software Pakistan | Multi-Warehouse | FlowERP",
    metaDesc:
      "Real-time multi-warehouse stock tracking, reservations, transfers, batch/expiry and low-stock alerts. Barcode ready. Free 14-day trial.",
    keywords: [
      "inventory management software Pakistan",
      "multi warehouse stock software",
      "stock control software Pakistan",
      "barcode inventory Pakistan",
      "warehouse management system Pakistan",
    ],
    capabilities: [
      { title: "Real-time Stock", desc: "Live quantity on hand, reserved and available across all warehouses." },
      { title: "Multi-warehouse", desc: "Manage unlimited warehouses and transfer stock between them with full traceability." },
      { title: "Reservations", desc: "Stock reserved against confirmed orders so you never oversell." },
      { title: "Batch & Expiry", desc: "Track batches, lot numbers and expiry dates — essential for pharma and food." },
      { title: "Adjustments", desc: "Record damages, losses and corrections with reason codes and audit trail." },
      { title: "Reorder Alerts", desc: "Automatic low-stock alerts at each product's reorder point." },
    ],
    workflow: [
      { step: "01", title: "Receive Stock", desc: "Book goods against a purchase order into the right warehouse." },
      { step: "02", title: "Track & Reserve", desc: "Stock updates live as orders reserve and dispatch it." },
      { step: "03", title: "Transfer", desc: "Move stock between warehouses with a documented transfer." },
      { step: "04", title: "Reorder", desc: "Get alerted at reorder points and raise a purchase order." },
    ],
    benefits: [
      "One source of truth for stock across locations",
      "Never oversell with automatic reservations",
      "Batch and expiry tracking built in",
      "Reorder before you run out",
    ],
    faqs: [
      { q: "Does it support multiple warehouses?", a: "Yes. Manage unlimited warehouses, view stock per location, and transfer between them with full traceability." },
      { q: "Can it track batches and expiry?", a: "Yes. Batch/lot numbers and expiry dates are supported — used heavily by pharmaceutical and food businesses." },
      { q: "Is barcode scanning supported?", a: "Yes. Products carry SKUs/barcodes and the system is built to work with barcode scanners for fast picking and stock counts." },
    ],
    relatedIndustries: [
      { name: "Pharmaceutical", slug: "pharmaceutical" },
      { name: "Retail & Wholesale", slug: "retail" },
      { name: "Textile", slug: "textile" },
    ],
  },
  distribution: {
    slug: "distribution",
    name: "Distribution & Routes",
    tagline: "From warehouse to doorstep, tracked",
    heroTitle: "Distribution & Route Management Software Pakistan",
    heroDesc:
      "Plan delivery routes, manage field sales, and track every dispatch from warehouse to customer. Built for FMCG and distribution businesses.",
    metaTitle: "Distribution & Route Management Software Pakistan | FlowERP",
    metaDesc:
      "Route planning, delivery management and field sales tracking for distribution and FMCG businesses in Pakistan. Free 14-day trial.",
    keywords: [
      "distribution software Pakistan",
      "FMCG distribution ERP Pakistan",
      "route management software Pakistan",
      "field sales software Pakistan",
      "delivery management software Pakistan",
    ],
    capabilities: [
      { title: "Route Planning", desc: "Define delivery routes and assign customers and vehicles to each." },
      { title: "Field Sales", desc: "Let order-bookers capture orders on the go, synced to the office." },
      { title: "Delivery Tracking", desc: "Track each dispatch from load-out to delivery confirmation." },
      { title: "Load Sheets", desc: "Generate vehicle load sheets so nothing goes missing off the truck." },
      { title: "Van Stock", desc: "Track stock loaded on each vehicle and reconcile at day end." },
      { title: "Territory Sales", desc: "See sales and coverage by route, area and salesperson." },
    ],
    workflow: [
      { step: "01", title: "Plan Route", desc: "Assign customers, vehicle and salesperson to a delivery route." },
      { step: "02", title: "Load Vehicle", desc: "Generate the load sheet and dispatch van stock." },
      { step: "03", title: "Deliver", desc: "Confirm deliveries and capture new orders in the field." },
      { step: "04", title: "Reconcile", desc: "Match van stock, cash and returns at day end." },
    ],
    benefits: [
      "Every delivery accounted for",
      "Field orders synced in real time",
      "No stock lost off the truck",
      "Sales visibility by route and area",
    ],
    faqs: [
      { q: "Is this suitable for FMCG distribution?", a: "Yes. Route planning, van stock, load sheets and field sales are built specifically for FMCG and distribution operations." },
      { q: "Can order-bookers capture orders in the field?", a: "Yes. Field sales orders sync back to the office so dispatch and invoicing continue without re-entry." },
      { q: "Can I reconcile van stock daily?", a: "Yes. Load-out, deliveries, returns and cash are reconciled at day end for each vehicle." },
    ],
    relatedIndustries: [
      { name: "Retail & Wholesale", slug: "retail" },
      { name: "Trading", slug: "trading" },
      { name: "Manufacturing", slug: "manufacturing" },
    ],
  },
  finance: {
    slug: "finance",
    name: "Finance & Accounting",
    tagline: "Books that reconcile themselves",
    heroTitle: "Accounting & Finance Software for Pakistani Businesses",
    heroDesc:
      "Double-entry general ledger, automated invoice posting, payments and financial reports — accounting that stays in sync with your operations.",
    metaTitle: "Accounting & Finance Software Pakistan | Double-Entry GL | FlowERP",
    metaDesc:
      "Double-entry accounting, automated invoice posting, payments, receivables/payables and financial reports for Pakistani businesses. Free 14-day trial.",
    keywords: [
      "accounting software Pakistan",
      "finance ERP Pakistan",
      "double entry accounting software Pakistan",
      "general ledger software Pakistan",
      "receivables payables software Pakistan",
    ],
    capabilities: [
      { title: "Double-entry GL", desc: "A proper general ledger with chart of accounts — every transaction balances." },
      { title: "Auto Posting", desc: "Invoices, payments and purchases post to the ledger automatically." },
      { title: "Receivables", desc: "Track what every customer owes and age it by bucket." },
      { title: "Payables", desc: "Track vendor bills and manage what you owe and when." },
      { title: "Payments", desc: "Record and match payments against invoices and bills." },
      { title: "Financial Reports", desc: "Trial balance, P&L, balance sheet and aging — ready any time." },
    ],
    workflow: [
      { step: "01", title: "Set Up Accounts", desc: "Start from a ready chart of accounts, tuned to your business." },
      { step: "02", title: "Operate", desc: "Sales, purchases and payments post to the ledger automatically." },
      { step: "03", title: "Reconcile", desc: "Match payments to invoices and reconcile bank accounts." },
      { step: "04", title: "Report", desc: "Pull P&L, balance sheet and aging whenever you need them." },
    ],
    benefits: [
      "Accounting always in sync with operations",
      "No manual journal entries for routine transactions",
      "Real receivables and payables aging",
      "Financial statements on demand",
    ],
    faqs: [
      { q: "Is it real double-entry accounting?", a: "Yes. FlowERP uses a proper double-entry general ledger with a chart of accounts — every transaction is balanced." },
      { q: "Do invoices post to the ledger automatically?", a: "Yes. Sales invoices, vendor bills and payments post to the general ledger automatically, so your books stay in sync." },
      { q: "Can I see receivables aging?", a: "Yes. Receivables and payables are aged by bucket (current, 1-30, 31-60, etc.) with full drill-down." },
    ],
    relatedIndustries: [
      { name: "Trading", slug: "trading" },
      { name: "Manufacturing", slug: "manufacturing" },
      { name: "Freight Forwarding", slug: "freight-forwarding" },
    ],
  },
  hr: {
    slug: "hr",
    name: "HR & Payroll",
    tagline: "People, attendance and pay in one place",
    heroTitle: "HR & Payroll Software for Pakistani Businesses",
    heroDesc:
      "Manage employees, attendance, leave and payroll — including daily-wage and piece-rate workers — in one system built for Pakistani businesses.",
    metaTitle: "HR & Payroll Software Pakistan | Attendance & Salary | FlowERP",
    metaDesc:
      "Employee management, attendance, leave approvals and automated payroll — including daily-wage and piece-rate workers. PKR payroll. Free 14-day trial.",
    keywords: [
      "HR software Pakistan",
      "payroll software Pakistan",
      "attendance software Pakistan",
      "salary management software Pakistan",
      "daily wage payroll software Pakistan",
    ],
    capabilities: [
      { title: "Employee Records", desc: "One profile per employee — documents, salary structure and history." },
      { title: "Attendance", desc: "Daily attendance capture, shifts and overtime tracking." },
      { title: "Leave Management", desc: "Leave requests and approvals with balances by type." },
      { title: "Payroll", desc: "Automated monthly payroll with allowances, deductions and tax." },
      { title: "Daily-wage & Piece-rate", desc: "Handle daily-wage and piece-rate workers, not just salaried staff." },
      { title: "Payslips", desc: "Generate payslips and a payroll register every cycle." },
    ],
    workflow: [
      { step: "01", title: "Add Employees", desc: "Set up profiles, salary structures and reporting lines." },
      { step: "02", title: "Track Attendance", desc: "Capture daily attendance, shifts and overtime." },
      { step: "03", title: "Approve Leave", desc: "Employees request leave; managers approve against balances." },
      { step: "04", title: "Run Payroll", desc: "Process payroll with allowances, deductions and generate payslips." },
    ],
    benefits: [
      "Payroll in minutes, not days",
      "Handles daily-wage and piece-rate workers",
      "Attendance feeds straight into pay",
      "Payslips and registers generated automatically",
    ],
    faqs: [
      { q: "Does it handle daily-wage workers?", a: "Yes. FlowERP handles daily-wage and piece-rate workers alongside salaried staff — a must for factories and mills." },
      { q: "Does attendance feed into payroll?", a: "Yes. Attendance, overtime and leave flow directly into the payroll calculation." },
      { q: "Can it generate payslips?", a: "Yes. Payslips and a full payroll register are generated each cycle." },
    ],
    relatedIndustries: [
      { name: "Textile", slug: "textile" },
      { name: "Manufacturing", slug: "manufacturing" },
      { name: "Steel & Metal", slug: "steel" },
    ],
  },
  reports: {
    slug: "reports",
    name: "Reports & BI",
    tagline: "Decisions backed by live data",
    heroTitle: "Business Intelligence & Reporting for Pakistani Businesses",
    heroDesc:
      "Live dashboards, KPI tracking and exportable reports across sales, inventory, finance and HR — so you decide with data, not gut feel.",
    metaTitle: "Business Intelligence & Reporting Software Pakistan | FlowERP",
    metaDesc:
      "Live dashboards, KPIs and exportable reports across sales, inventory, finance and HR. Real-time business intelligence for Pakistani SMEs. Free trial.",
    keywords: [
      "business intelligence software Pakistan",
      "ERP reporting software Pakistan",
      "dashboard software Pakistan",
      "KPI reporting software Pakistan",
      "analytics software Pakistan",
    ],
    capabilities: [
      { title: "Live Dashboards", desc: "Real-time revenue, orders, stock and profit at a glance." },
      { title: "KPI Tracking", desc: "Track the metrics that matter and spot trends early." },
      { title: "Sales Reports", desc: "By customer, product, route, salesperson and period." },
      { title: "Financial Reports", desc: "P&L, balance sheet, receivables and payables aging." },
      { title: "Inventory Reports", desc: "Stock valuation, movement and low-stock analysis." },
      { title: "Export", desc: "Export any report to Excel/PDF for sharing and filing." },
    ],
    workflow: [
      { step: "01", title: "Operate in FlowERP", desc: "Every transaction becomes data automatically — no manual entry." },
      { step: "02", title: "See Live Dashboards", desc: "Open the dashboard for a real-time view of the business." },
      { step: "03", title: "Drill Down", desc: "Filter by period, customer, product or location to find the why." },
      { step: "04", title: "Export & Share", desc: "Export to Excel/PDF for meetings, filings and stakeholders." },
    ],
    benefits: [
      "One real-time view of the whole business",
      "No more compiling reports by hand",
      "Spot problems before they cost you",
      "Export anything for sharing",
    ],
    faqs: [
      { q: "Are the dashboards real-time?", a: "Yes. Dashboards reflect live data from your operations — sales, inventory, finance and HR — as it happens." },
      { q: "Can I export reports?", a: "Yes. Any report can be exported to Excel or PDF for sharing, meetings and filings." },
      { q: "Do I need a separate BI tool?", a: "No. Reporting and dashboards are built into FlowERP, so you don't need a separate business intelligence tool." },
    ],
    relatedIndustries: [
      { name: "Trading", slug: "trading" },
      { name: "Retail & Wholesale", slug: "retail" },
      { name: "Manufacturing", slug: "manufacturing" },
    ],
  },
};
