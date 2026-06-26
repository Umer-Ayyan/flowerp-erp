/**
 * Extended Playwright test fixtures.
 *
 * Usage:
 *   import { test, expect } from "@/tests/fixtures";
 *   test("my test", async ({ orgAPage, orgBPage, orgAToken }) => { ... });
 */

import { test as base, BrowserContext, Page } from "@playwright/test";
import { loginAs } from "../helpers/auth.helper";
import { getTestToken, apiLogin } from "../helpers/api.helper";

export type Fixtures = {
  orgAContext: BrowserContext;
  orgAPage: Page;
  orgAToken: string;
  orgASlug: string;
  orgBContext: BrowserContext;
  orgBPage: Page;
  orgBToken: string;
  orgBSlug: string;
};

const ORG_A = {
  email:    process.env.TEST_ORG_A_EMAIL    || "qa-alpha@flowerp-test.dev",
  password: process.env.TEST_ORG_A_PASSWORD || "QaAlpha20260101",
  slug:     process.env.TEST_ORG_A_SLUG     || "qa-alpha-corp",
};

const ORG_B = {
  email:    process.env.TEST_ORG_B_EMAIL    || "qa-beta@flowerp-test.dev",
  password: process.env.TEST_ORG_B_PASSWORD || "QaBeta20260101",
  slug:     process.env.TEST_ORG_B_SLUG     || "qa-beta-corp",
};

/**
 * Seed a browser context with both cookies AND the Zustand auth-storage
 * localStorage entry. The dashboard layout guards via isAuthenticated from
 * localStorage — injecting only cookies is not enough.
 */
async function seedBrowserAuth(
  ctx: BrowserContext,
  token: string,
  slug: string,
  user: any,
) {
  await ctx.addCookies([
    { name: "access_token", value: token, domain: "localhost", path: "/", httpOnly: false, secure: false, sameSite: "Lax" },
    { name: "org_slug",     value: slug,  domain: "localhost", path: "/", httpOnly: false, secure: false, sameSite: "Lax" },
  ]);
  // Seed Zustand persisted state so dashboard layout sees isAuthenticated=true
  await ctx.addInitScript(
    ({ user: u }) => {
      localStorage.setItem(
        "auth-storage",
        JSON.stringify({ state: { user: u, isAuthenticated: true }, version: 0 }),
      );
    },
    { user },
  );
}

export const test = base.extend<Fixtures>({
  orgAToken: async ({}, use) => {
    const token = await getTestToken(ORG_A.email, ORG_A.password, "orgA");
    await use(token);
  },

  orgASlug: async ({}, use) => {
    await use(ORG_A.slug);
  },

  orgAContext: async ({ browser }, use) => {
    const ctx = await browser.newContext();
    const loginData = await apiLogin(ORG_A.email, ORG_A.password);
    await seedBrowserAuth(ctx, loginData.access_token, ORG_A.slug, loginData.user);
    await use(ctx);
    await ctx.close();
  },

  orgAPage: async ({ orgAContext }, use) => {
    const page = await orgAContext.newPage();
    await use(page);
    await page.close();
  },

  orgBToken: async ({}, use) => {
    const token = await getTestToken(ORG_B.email, ORG_B.password, "orgB");
    await use(token);
  },

  orgBSlug: async ({}, use) => {
    await use(ORG_B.slug);
  },

  orgBContext: async ({ browser }, use) => {
    const ctx = await browser.newContext();
    const loginData = await apiLogin(ORG_B.email, ORG_B.password);
    await seedBrowserAuth(ctx, loginData.access_token, ORG_B.slug, loginData.user);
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
