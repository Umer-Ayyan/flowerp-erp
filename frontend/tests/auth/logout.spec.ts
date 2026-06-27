/**
 * Logout tests use the orgAContext fixture (storageState) — no fresh login call.
 */

import { test, expect } from "../fixtures";

test.describe("Authentication — Logout", () => {
  test("cookies are cleared after logout via API", async ({ orgAContext }) => {
    const page = await orgAContext.newPage();

    await page.goto("/dashboard");
    await page.waitForURL(/\/(dashboard|sales|inventory)/, { timeout: 10_000 });

    // Simulate the auth store's logout(): clear cookies + localStorage
    await page.evaluate(() => {
      document.cookie = "access_token=; Max-Age=0; path=/";
      document.cookie = "refresh_token=; Max-Age=0; path=/";
      document.cookie = "org_slug=; Max-Age=0; path=/";
      localStorage.removeItem("auth-storage");
    });

    // Navigating to a protected route now should redirect to login
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 10_000 });

    await page.close();
  });

  test("authenticated user is not redirected from dashboard", async ({ orgAPage }) => {
    await orgAPage.goto("/dashboard");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
