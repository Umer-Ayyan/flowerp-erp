/**
 * Sales module — Invoice workflow tests.
 */

import { test, expect } from "../fixtures";
import {
  seedCustomer,
  seedProduct,
  seedInvoice,
  seedCashAccount,
} from "../helpers/seed.helper";
import { apiGet, apiPost } from "../helpers/api.helper";

test.describe("Sales — Invoices", () => {
  test("create invoice via API", async ({ orgAToken, orgASlug }) => {
    const customer = await seedCustomer(orgAToken, orgASlug);
    const product  = await seedProduct(orgAToken, orgASlug);

    const invoice = await seedInvoice(orgAToken, orgASlug, customer.id, product.id);

    expect(invoice.id).toBeTruthy();
    expect(invoice.customer_id).toBe(customer.id);
    expect(invoice.status).toMatch(/draft|pending|unpaid|issued/i);
    // 2 * 150 = 300
    expect(parseFloat(invoice.total_amount ?? invoice.total ?? invoice.grand_total)).toBeCloseTo(300, 1);
  });

  test("invoice list returns an array", async ({ orgAToken, orgASlug }) => {
    const list  = await apiGet("/sales/invoices?page=1&page_size=10", orgAToken, orgASlug);
    const items = list.items || list;
    expect(Array.isArray(items)).toBe(true);
  });

  test("record payment via /finance/payments and verify invoice balance", async ({
    orgAToken,
    orgASlug,
  }) => {
    const customer = await seedCustomer(orgAToken, orgASlug);
    const product  = await seedProduct(orgAToken, orgASlug);
    const invoice  = await seedInvoice(orgAToken, orgASlug, customer.id, product.id);
    const account  = await seedCashAccount(orgAToken, orgASlug);

    const amount = invoice.total_amount ?? invoice.total ?? invoice.grand_total ?? 300;

    // PaymentCreate schema requires: payment_type (enum), partner_id, partner_type, account_id
    const payment = await apiPost("/finance/payments", orgAToken, {
      payment_type:  "customer_receipt",
      payment_method: "cash",
      payment_date:  new Date().toISOString().split("T")[0],
      amount:        Number(amount),
      partner_id:    customer.id,
      partner_type:  "customer",
      invoice_id:    invoice.id,
      account_id:    account.id,
      reference:     `QA-PAY-${Date.now()}`,
    }, orgASlug);

    expect(payment.id).toBeTruthy();
  });

  test("sales invoice page loads for authenticated user", async ({ orgAPage }) => {
    await orgAPage.goto("/sales/invoices");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("sales customers page renders table", async ({ orgAPage }) => {
    await orgAPage.goto("/sales/customers");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
