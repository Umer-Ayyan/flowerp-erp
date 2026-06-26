/**
 * Seed helpers — create minimal test data via API for each module.
 * All names/codes are prefixed with "QA_" so they're identifiable in the DB.
 *
 * Field names are verified against the live OpenAPI spec at:
 * https://flowerp-erp.onrender.com/api/openapi.json
 */

import { apiPost, apiGet } from "./api.helper";

export async function seedCustomer(token: string, slug: string) {
  const ts = Date.now();
  return apiPost("/sales/customers", token, {
    // "code" is required by CustomerCreate schema
    code: `QA-CUST-${ts}`,
    name: `QA_Customer_${ts}`,
    email: `qa-customer-${ts}@test.dev`,
    phone: "03001234567",
    type: "retail",
  }, slug);
}

export async function seedProduct(token: string, slug: string) {
  const ts = Date.now();
  return apiPost("/inventory/products", token, {
    // Only "sku" and "name" are required by ProductCreate schema
    name: `QA_Product_${ts}`,
    sku: `QA-SKU-${ts}`,
    cost_price: "100.00",
    sale_price: "150.00",
    tax_rate: "0",
  }, slug);
}

export async function seedWarehouse(token: string, slug: string) {
  const ts = Date.now();
  return apiPost("/inventory/warehouses", token, {
    name: `QA_Warehouse_${ts}`,
    code: `QA-WH-${ts}`,
    address: "Test Warehouse Address",
    city: "Karachi",
    is_active: true,
  }, slug);
}

export async function seedInvoice(
  token: string,
  slug: string,
  customerId: string,
  productId: string
) {
  const today = new Date().toISOString().split("T")[0];
  const due   = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
  return apiPost("/sales/invoices", token, {
    customer_id:   customerId,
    // invoice_date is required by InvoiceCreate schema
    invoice_date:  today,
    due_date:      due,
    items: [
      {
        product_id:   productId,
        // "description" and "quantity" are required by InvoiceItemCreate schema
        description:  "QA Test Item",
        quantity:     2,
        unit_price:   "150.00",
        discount_percent: 0,
        tax_percent:  0,
      },
    ],
    notes: "QA Test Invoice",
  }, slug);
}

export async function seedEmployee(token: string, slug: string) {
  const ts = Date.now();
  return apiPost("/hr/employees", token, {
    // Required by EmployeeCreate: first_name, last_name, joining_date
    first_name:       "QA",
    last_name:        `Employee_${ts}`,
    email:            `qa-emp-${ts}@test.dev`,
    phone:            "03001234568",
    joining_date:     "2026-01-01",
    basic_salary:     "50000.00",
    employment_type:  "full_time",
  }, slug);
}

export async function seedCashAccount(token: string, slug: string) {
  // Finance accounts may already exist — idempotently create or return existing
  const accounts = await apiGet("/finance/accounts", token, slug);
  const list: any[] = accounts.items || accounts;
  const existing = list.find((a: any) => a.code === "1100");
  if (existing) return existing;
  return apiPost("/finance/accounts", token, {
    code: "1100",
    name: "Cash",
    type: "asset",
  }, slug);
}

export async function seedLead(token: string, slug: string) {
  const ts = Date.now();
  return apiPost("/crm/leads", token, {
    title:         `QA_Lead_${ts}`,
    contact_name:  "QA Contact",
    source:        "website",
    status:        "new",
    value:         "10000.00",
  }, slug);
}

/**
 * Seed a journal entry via /finance/journal-entries.
 * Lines require account_id (UUID), not account_code.
 * Fetches the first two accounts from the org's chart of accounts to build the entry.
 */
async function ensureAccounts(token: string, slug: string): Promise<any[]> {
  const needed = [
    { code: "1000", name: "Cash",          type: "asset"   },
    { code: "4000", name: "Sales Revenue", type: "revenue" },
  ];

  let res  = await apiGet("/finance/accounts", token, slug);
  let list: any[] = res.items || res;

  for (const acct of needed) {
    if (!list.find((a: any) => a.code === acct.code)) {
      try {
        await apiPost("/finance/accounts", token, acct, slug);
      } catch (_) { /* already exists or race — ignore */ }
    }
  }

  // Re-fetch after any inserts
  res  = await apiGet("/finance/accounts", token, slug);
  list = res.items || res;
  return list;
}

export async function seedJournalEntry(token: string, slug: string) {
  const today = new Date().toISOString().split("T")[0];

  // Guarantee at least 2 accounts before trying to create a balanced entry
  const list = await ensureAccounts(token, slug);

  if (list.length < 2) {
    throw new Error("seedJournalEntry: org has fewer than 2 accounts — cannot create balanced entry");
  }

  const debitAccount  = list[0].id;
  const creditAccount = list[1].id;

  const ts = Date.now();
  return apiPost("/finance/journal-entries", token, {
    reference:   `QA-JV-${ts}`,
    date:        today,
    description: `QA Test Journal Entry ${ts}`,
    lines: [
      { account_id: debitAccount,  debit: 1000, credit: 0 },
      { account_id: creditAccount, debit: 0,    credit: 1000 },
    ],
  }, slug);
}
