/**
 * Inventory module — Products and Stock tests.
 */

import { test, expect } from "../fixtures";
import { seedProduct, seedWarehouse } from "../helpers/seed.helper";
import { apiGet, apiPost, apiPut } from "../helpers/api.helper";

test.describe("Inventory — Products", () => {
  test("create a product", async ({ orgAToken, orgASlug }) => {
    const product = await seedProduct(orgAToken, orgASlug);
    expect(product.id).toBeTruthy();
    expect(product.sku).toContain("QA-SKU");
    expect(parseFloat(product.sale_price)).toBeCloseTo(150, 1);
  });

  test("product list returns created product", async ({ orgAToken, orgASlug }) => {
    const product = await seedProduct(orgAToken, orgASlug);
    const list    = await apiGet("/inventory/products", orgAToken, orgASlug);
    const items   = list.items || list;
    const found   = items.some((p: any) => p.id === product.id);
    expect(found).toBe(true);
  });

  test("update product sale price", async ({ orgAToken, orgASlug }) => {
    const product = await seedProduct(orgAToken, orgASlug);
    const updated = await apiPut(`/inventory/products/${product.id}`, orgAToken, {
      sale_price: "200.00",
    }, orgASlug);
    expect(parseFloat(updated.sale_price)).toBeCloseTo(200, 1);
  });

  test("create warehouse", async ({ orgAToken, orgASlug }) => {
    const warehouse = await seedWarehouse(orgAToken, orgASlug);
    expect(warehouse.id).toBeTruthy();
    expect(warehouse.name).toContain("QA_Warehouse");
  });

  test("products page renders without error", async ({ orgAPage }) => {
    await orgAPage.goto("/inventory/products");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("stock levels page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/inventory/stock");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("warehouses page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/inventory/warehouses");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
