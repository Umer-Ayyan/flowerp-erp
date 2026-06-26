/**
 * Manufacturing module — Bill of Materials and Work Orders.
 */

import { test, expect } from "../fixtures";
import { seedProduct } from "../helpers/seed.helper";
import { apiPost, apiGet } from "../helpers/api.helper";

test.describe("Manufacturing — BOM & Work Orders", () => {
  test("create a bill of materials", async ({ orgAToken, orgASlug }) => {
    const finished = await seedProduct(orgAToken, orgASlug);
    const raw      = await seedProduct(orgAToken, orgASlug);

    const bom = await apiPost("/manufacturing/bom", orgAToken, {
      product_id: finished.id,
      name: `QA BOM ${Date.now()}`,
      quantity: "1",
      unit: "pcs",
      items: [
        {
          product_id: raw.id,
          quantity: "2",
          unit: "kg",
          unit_cost: "50.00",
        },
      ],
    }, orgASlug);

    expect(bom.id).toBeTruthy();
    expect(bom.product_id).toBe(finished.id);
  });

  test("create a work order against a BOM", async ({ orgAToken, orgASlug }) => {
    const finished = await seedProduct(orgAToken, orgASlug);
    const raw      = await seedProduct(orgAToken, orgASlug);

    const bom = await apiPost("/manufacturing/bom", orgAToken, {
      product_id: finished.id,
      name: `QA BOM WO ${Date.now()}`,
      quantity: "1",
      unit: "pcs",
      items: [{ product_id: raw.id, quantity: "1", unit: "kg", unit_cost: "50.00" }],
    }, orgASlug);

    const wo = await apiPost("/manufacturing/work-orders", orgAToken, {
      bom_id: bom.id,
      planned_qty: "10",
      planned_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
      notes: "QA Test Work Order",
    }, orgASlug);

    expect(wo.id).toBeTruthy();
    expect(wo.status).toMatch(/draft|planned|open/i);
  });

  test("manufacturing page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/manufacturing");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
