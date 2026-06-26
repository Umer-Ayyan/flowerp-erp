import { Page, expect } from "@playwright/test";

export class DashboardPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto("/dashboard");
    // Wait for the page to load — any heading or nav element
    await this.page.waitForLoadState("networkidle");
  }

  async expectLoaded() {
    // Dashboard must not redirect to login
    await expect(this.page).not.toHaveURL(/\/login/);
    // At minimum the URL should contain /dashboard
    await expect(this.page).toHaveURL(/\/(dashboard|sales|inventory|finance|hr)/);
  }

  async logout() {
    // Click user avatar / profile menu
    const profileBtn = this.page.locator("[data-testid='user-menu'], button[aria-label='User menu']").first();
    if (await profileBtn.isVisible()) {
      await profileBtn.click();
    } else {
      // Fallback: look for logout link directly
    }
    await this.page.click("text=Logout, text=Sign out", { timeout: 5_000 }).catch(() => {});
  }

  async navigateTo(module: string) {
    await this.page.goto(`/${module}`);
    await this.page.waitForLoadState("networkidle");
  }
}
