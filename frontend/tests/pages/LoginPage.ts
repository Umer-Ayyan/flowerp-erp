import { Page, expect } from "@playwright/test";

export class LoginPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto("/login");
    await expect(this.page.locator("input[type='email']")).toBeVisible();
  }

  async login(email: string, password: string) {
    await this.page.fill("input[type='email']", email);
    await this.page.fill("input[type='password']", password);
    await this.page.click("button[type='submit']");
  }

  async expectRedirectToDashboard() {
    await this.page.waitForURL("**/dashboard", { timeout: 15_000 });
  }

  async expectError(text?: string) {
    const toast = this.page.locator("[data-sonner-toast], [class*='toast'], [role='alert']").first();
    await expect(toast).toBeVisible({ timeout: 8_000 });
    if (text) await expect(toast).toContainText(text);
  }

  async clickForgotPassword() {
    await this.page.click("text=Forgot password?");
  }

  async submitForgotPassword(email: string) {
    await this.page.fill("input[type='email']", email);
    await this.page.click("button[type='submit']");
  }
}
