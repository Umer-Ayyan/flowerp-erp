/**
 * Multi-tenancy isolation tests.
 *
 * These tests are critical: they verify that Org A cannot see Org B's data
 * and vice versa. Each test creates data in one org and asserts the other
 * org cannot access it — purely via API.
 */

import { test, expect } from "../fixtures";
import {
  seedCustomer,
  seedProduct,
  seedEmployee,
} from "../helpers/seed.helper";
import { apiGet } from "../helpers/api.helper";

test.describe("Multi-tenancy — Tenant Data Isolation", () => {
  test("customers created in Org A are not visible to Org B", async ({
    orgAToken,
    orgASlug,
    orgBToken,
    orgBSlug,
  }) => {
    const customer = await seedCustomer(orgAToken, orgASlug);
    const orgAId   = customer.id as string;

    // Org A can fetch the customer
    const fromA = await apiGet(`/sales/customers/${orgAId}`, orgAToken, orgASlug);
    expect(fromA.id).toBe(orgAId);

    // Org B should receive 403 or 404
    const res = await fetch(
      `${process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1"}/sales/customers/${orgAId}`,
      {
        headers: {
          Authorization: `Bearer ${orgBToken}`,
          "X-Tenant-Slug": orgBSlug,
        },
      }
    );
    expect([403, 404]).toContain(res.status);
  });

  test("products created in Org A are not visible to Org B", async ({
    orgAToken,
    orgASlug,
    orgBToken,
    orgBSlug,
  }) => {
    const product = await seedProduct(orgAToken, orgASlug);
    const productId = product.id as string;

    // Org A can list its own products and find this one
    const listA = await apiGet("/inventory/products", orgAToken, orgASlug);
    const found  = (listA.items || listA).some((p: any) => p.id === productId);
    expect(found).toBe(true);

    // Org B's product list should NOT contain Org A's product
    const listB = await apiGet("/inventory/products", orgBToken, orgBSlug);
    const leaked = (listB.items || listB).some((p: any) => p.id === productId);
    expect(leaked).toBe(false);
  });

  test("employees created in Org A are not visible to Org B", async ({
    orgAToken,
    orgASlug,
    orgBToken,
    orgBSlug,
  }) => {
    const employee = await seedEmployee(orgAToken, orgASlug);
    const empId = employee.id as string;

    const res = await fetch(
      `${process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1"}/hr/employees/${empId}`,
      {
        headers: {
          Authorization: `Bearer ${orgBToken}`,
          "X-Tenant-Slug": orgBSlug,
        },
      }
    );
    expect([403, 404]).toContain(res.status);
  });

  test("unauthenticated request to protected endpoint returns 401", async () => {
    const API = process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";
    const res = await fetch(`${API}/sales/customers`, {
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status).toBe(401);
  });

  test("expired/invalid token returns 401", async () => {
    const API = process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";
    const res = await fetch(`${API}/sales/customers`, {
      headers: {
        Authorization: "Bearer this.is.an.invalid.jwt.token",
        "Content-Type": "application/json",
      },
    });
    expect(res.status).toBe(401);
  });
});
