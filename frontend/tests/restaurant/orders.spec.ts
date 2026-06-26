/**
 * Restaurant module — Menu items, tables, and orders.
 */

import { test, expect } from "../fixtures";
import { apiPost, apiGet } from "../helpers/api.helper";

async function seedMenuItem(token: string, slug: string) {
  // Correct endpoint is /restaurant/menu/items (nested under /menu/)
  return apiPost("/restaurant/menu/items", token, {
    name: `QA Item ${Date.now()}`,
    category: "Main Course",
    price: "250.00",
    cost: "100.00",
    tax_rate: "0",
    is_available: true,
  }, slug);
}

async function seedTable(token: string, slug: string) {
  return apiPost("/restaurant/tables", token, {
    name: `QA Table ${Date.now()}`,
    capacity: 4,
    is_active: true,
  }, slug);
}

test.describe("Restaurant — Orders", () => {
  test("create a menu item", async ({ orgAToken, orgASlug }) => {
    const item = await seedMenuItem(orgAToken, orgASlug);
    expect(item.id).toBeTruthy();
    expect(parseFloat(item.price)).toBeCloseTo(250, 1);
  });

  test("create a table", async ({ orgAToken, orgASlug }) => {
    const table = await seedTable(orgAToken, orgASlug);
    expect(table.id).toBeTruthy();
    expect(table.capacity).toBe(4);
  });

  test("create a restaurant order", async ({ orgAToken, orgASlug }) => {
    const item  = await seedMenuItem(orgAToken, orgASlug);
    const table = await seedTable(orgAToken, orgASlug);

    const order = await apiPost("/restaurant/orders", orgAToken, {
      table_id: table.id,
      order_type: "dine_in",
      items: [{ menu_item_id: item.id, qty: "2", notes: "" }],
    }, orgASlug);

    expect(order.id).toBeTruthy();
    expect(order.status).toMatch(/pending|open|new/i);
    // Total = 2 * 250 = 500
    expect(parseFloat(order.total || order.subtotal)).toBeGreaterThan(0);
  });

  test("restaurant page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/restaurant");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("restaurant menu page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/restaurant/menu");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
