/**
 * Finance module — Journal entries and chart of accounts.
 */

import { test, expect } from "../fixtures";
import { seedJournalEntry } from "../helpers/seed.helper";
import { apiGet } from "../helpers/api.helper";

test.describe("Finance — Journal & Accounts", () => {
  test("create balanced journal entry", async ({ orgAToken, orgASlug }) => {
    const entry = await seedJournalEntry(orgAToken, orgASlug);
    expect(entry.id).toBeTruthy();
    expect(entry.reference).toContain("QA-JV");
  });

  test("journal list returns entries for this org", async ({ orgAToken, orgASlug }) => {
    await seedJournalEntry(orgAToken, orgASlug);
    const list  = await apiGet("/finance/journal", orgAToken, orgASlug);
    const items = list.items || list;
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(0);
  });

  test("chart of accounts endpoint returns account list", async ({ orgAToken, orgASlug }) => {
    const accounts = await apiGet("/finance/accounts", orgAToken, orgASlug);
    const items    = accounts.items || accounts;
    expect(Array.isArray(items)).toBe(true);
    // Every org should have at least some default accounts seeded
    expect(items.length).toBeGreaterThan(0);
  });

  test("finance dashboard page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/finance");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });

  test("chart of accounts page renders", async ({ orgAPage }) => {
    await orgAPage.goto("/finance/accounts");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
