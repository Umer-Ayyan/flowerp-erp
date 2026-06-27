/**
 * Extended Playwright test fixtures.
 *
 * Authentication strategy — zero login calls at test time:
 *
 *   orgAToken / orgBToken  — reads JWT from .pw-tokens.json (written by global.setup)
 *   orgAContext / orgBPage — loads storageState from .auth/org-a.json (written by global.setup)
 *
 * Only global.setup calls apiLogin (exactly 2 calls per suite run).
 * Tests that use these fixtures never hit /auth/login.
 *
 * Usage:
 *   import { test, expect } from "@/tests/fixtures";
 *   test("my test", async ({ orgAPage, orgAToken }) => { ... });
 */

import { test as base, BrowserContext, Page } from "@playwright/test";
import { loadToken } from "../helpers/api.helper";
import { AUTH_FILE_A, AUTH_FILE_B } from "../helpers/auth-state";

export type Fixtures = {
  orgAContext: BrowserContext;
  orgAPage:    Page;
  orgAToken:   string;
  orgASlug:    string;
  orgBContext: BrowserContext;
  orgBPage:    Page;
  orgBToken:   string;
  orgBSlug:    string;
};

const ORG_A_SLUG = process.env.TEST_ORG_A_SLUG || "qa-alpha-corp";
const ORG_B_SLUG = process.env.TEST_ORG_B_SLUG || "qa-beta-corp";

export const test = base.extend<Fixtures>({

  // ── API-only token fixtures (no browser, no login) ─────────────────────────

  orgAToken: async ({}, use) => {
    const token = loadToken("orgA");
    if (!token) throw new Error("orgA token missing — run global setup first (npm test)");
    await use(token);
  },

  orgASlug: async ({}, use) => {
    await use(ORG_A_SLUG);
  },

  orgBToken: async ({}, use) => {
    const token = loadToken("orgB");
    if (!token) throw new Error("orgB token missing — run global setup first (npm test)");
    await use(token);
  },

  orgBSlug: async ({}, use) => {
    await use(ORG_B_SLUG);
  },

  // ── Browser context fixtures (storageState — no login) ─────────────────────
  // storageState injects cookies + localStorage written by global.setup.
  // Each test gets an isolated browser context derived from the same saved state.

  orgAContext: async ({ browser }, use) => {
    const ctx = await browser.newContext({ storageState: AUTH_FILE_A });
    await use(ctx);
    await ctx.close();
  },

  orgAPage: async ({ orgAContext }, use) => {
    const page = await orgAContext.newPage();
    await use(page);
    await page.close();
  },

  orgBContext: async ({ browser }, use) => {
    const ctx = await browser.newContext({ storageState: AUTH_FILE_B });
    await use(ctx);
    await ctx.close();
  },

  orgBPage: async ({ orgBContext }, use) => {
    const page = await orgBContext.newPage();
    await use(page);
    await page.close();
  },
});

export { expect } from "@playwright/test";
