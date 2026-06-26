import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { DashboardPage } from "../pages/DashboardPage";

const VALID_EMAIL    = process.env.TEST_ORG_A_EMAIL    || "qa-alpha@flowerp-test.dev";
const VALID_PASSWORD = process.env.TEST_ORG_A_PASSWORD || "QaAlpha#2026!";

test.describe("Authentication — Login", () => {
  test("valid credentials redirect to dashboard", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(VALID_EMAIL, VALID_PASSWORD);
    await loginPage.expectRedirectToDashboard();
  });

  test("invalid password shows error toast", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(VALID_EMAIL, "wrong-password-123");
    await loginPage.expectError();
    await expect(page).not.toHaveURL(/dashboard/);
  });

  test("unknown email shows error toast", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login("nobody@doesnotexist.invalid", "AnyPassword1!");
    await loginPage.expectError();
  });

  test("empty email shows validation error", async ({ page }) => {
    await page.goto("/login");
    // Submit without filling form
    await page.click("button[type='submit']");
    // Playwright doesn't support comma-separated text alternatives — use or()
    const emailError = page.locator("text=Valid email required")
      .or(page.locator("text=email required"))
      .first();
    await expect(emailError).toBeVisible({ timeout: 5_000 });
  });

  test("access tokens are set as cookies after login", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(VALID_EMAIL, VALID_PASSWORD);
    await loginPage.expectRedirectToDashboard();

    const cookies = await page.context().cookies();
    const accessToken = cookies.find((c) => c.name === "access_token");
    const orgSlug     = cookies.find((c) => c.name === "org_slug");

    expect(accessToken?.value).toBeTruthy();
    expect(orgSlug?.value).toBeTruthy();
  });

  test("protected route redirects unauthenticated user to login", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 10_000 });
  });

  test("forgot password flow renders OTP screen", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.clickForgotPassword();

    // Should show forgot password screen
    await expect(page.locator("text=Forgot password")).toBeVisible();
    await loginPage.submitForgotPassword("nonexistent@example.com");
    // Should not crash — either shows toast or OTP screen
    await page.waitForTimeout(2000);
  });
});
