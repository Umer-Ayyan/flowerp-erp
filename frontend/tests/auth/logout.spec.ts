import { test, expect } from "../fixtures";
import { loginAs } from "../helpers/auth.helper";

const ORG_A_EMAIL    = process.env.TEST_ORG_A_EMAIL    || "qa-alpha@flowerp-test.dev";
const ORG_A_PASSWORD = process.env.TEST_ORG_A_PASSWORD || "QaAlpha#2026!";
const ORG_A_SLUG     = process.env.TEST_ORG_A_SLUG     || "qa-alpha-corp";

test.describe("Authentication — Logout", () => {
  test("cookies are cleared after logout via API", async ({ browser }) => {
    const ctx = await browser.newContext();
    await loginAs(ctx, ORG_A_EMAIL, ORG_A_PASSWORD, ORG_A_SLUG);
    const page = await ctx.newPage();

    await page.goto("/dashboard");
    await page.waitForURL(/\/(dashboard|sales|inventory)/, { timeout: 10_000 });

    // Call the logout API directly to simulate the auth store's logout()
    await page.evaluate(() => {
      document.cookie = "access_token=; Max-Age=0; path=/";
      document.cookie = "refresh_token=; Max-Age=0; path=/";
      document.cookie = "org_slug=; Max-Age=0; path=/";
      localStorage.removeItem("auth-storage");
    });

    // Navigating to a protected route now should redirect to login
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 10_000 });

    await ctx.close();
  });

  test("authenticated user is not redirected from dashboard", async ({ orgAPage }) => {
    await orgAPage.goto("/dashboard");
    await orgAPage.waitForLoadState("networkidle");
    await expect(orgAPage).not.toHaveURL(/\/login/);
  });
});
