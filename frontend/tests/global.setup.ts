/**
 * Global setup — runs once before the entire test suite.
 *
 * Authentication strategy (Playwright storageState pattern):
 *
 *   1. Login once per org via API (2 total login calls for the full suite).
 *   2. Seed a headless browser context with cookies + Zustand localStorage.
 *   3. Save the full browser state to .auth/org-a.json / .auth/org-b.json.
 *   4. Save raw JWT tokens to .pw-tokens.json for API-only tests.
 *
 * All fixtures load from these files — zero additional login calls at test time.
 */

import { test as setup, chromium } from "@playwright/test";
import { saveToken } from "./helpers/api.helper";
import { AUTH_FILE_A, AUTH_FILE_B } from "./helpers/auth-state";
import * as path from "path";
import * as fs from "fs";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const API_URL  = process.env.PLAYWRIGHT_API_URL  || "http://localhost:8000/api/v1";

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
 * Ensure the org exists: try login first, register only on 401/404 (first-time setup).
 * Throws immediately on 429 — never fall through to registration when rate-limited.
 * Runs sequentially (not in parallel) to avoid exhausting the 5/min login budget.
 */
async function ensureOrg(org: typeof ORG_A, companyName: string, lastName: string) {
  const loginRes = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: org.email, password: org.password }),
  });

  if (loginRes.status === 429) {
    throw new Error(
      `Rate limited during setup login for ${org.email}. ` +
      `Wait 60 seconds and retry: PLAYWRIGHT_API_URL=${API_URL} npm test`,
    );
  }

  if (loginRes.ok) {
    const data = await loginRes.json();
    if (data.access_token) {
      return { access_token: data.access_token, user: data.user, source: "login" as const };
    }
  }

  // Login returned 401/404 — org doesn't exist yet, register for first-time setup
  const regRes = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      company_name: companyName,
      slug: org.slug,
      industry: "general",
      country: "Pakistan",
      currency: "PKR",
      first_name: "QA",
      last_name: lastName,
      email: org.email,
      password: org.password,
    }),
  });

  if (regRes.status === 400) {
    const body = await regRes.json().catch(() => ({}));
    const msg = (body as any)?.detail ?? JSON.stringify(body);
    // "slug already taken" / "email in use" → org exists, login must have failed for another reason
    throw new Error(`Registration returned 400 for ${org.email}: ${msg}. Check credentials in .env.test`);
  }

  if (!regRes.ok) {
    throw new Error(`Registration failed for ${org.email}: HTTP ${regRes.status}`);
  }

  const data = await regRes.json();
  return { access_token: data.access_token, user: data.user, source: "register" as const };
}

/**
 * Seed a browser context with the stored auth state and save it to disk.
 * Captures cookies + Zustand localStorage in a single storageState file.
 */
async function saveStorageState(
  token: string,
  slug: string,
  user: any,
  outPath: string,
) {
  const url    = new URL(BASE_URL);
  const domain = url.hostname;
  const secure = url.protocol === "https:";

  const browser = await chromium.launch();
  const ctx = await browser.newContext();

  await ctx.addCookies([
    { name: "access_token", value: token, domain, path: "/", httpOnly: false, secure, sameSite: "Lax" },
    { name: "org_slug",     value: slug,  domain, path: "/", httpOnly: false, secure, sameSite: "Lax" },
  ]);

  // Navigate to the app so the domain is established for localStorage writes
  const page = await ctx.newPage();
  try {
    await page.goto(BASE_URL, { timeout: 30_000, waitUntil: "domcontentloaded" });
  } catch {
    // Dev server may be slow on first launch — localStorage seeding still works
  }

  // Inject Zustand auth-storage so route guards see isAuthenticated=true
  await page.evaluate((u) => {
    localStorage.setItem(
      "auth-storage",
      JSON.stringify({ state: { user: u, isAuthenticated: true }, version: 0 }),
    );
  }, user);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await ctx.storageState({ path: outPath });

  await page.close();
  await ctx.close();
  await browser.close();
}

setup("create test organizations", async () => {
  // Sequential — avoids burning the 5/min login budget with parallel requests
  const resA = await ensureOrg(ORG_A, "QA Alpha Corp", "AlphaAdmin");
  const resB = await ensureOrg(ORG_B, "QA Beta Corp", "BetaAdmin");

  // Persist raw JWT tokens for API-only tests (orgAToken / orgBToken fixtures)
  if (resA.access_token) saveToken("orgA", resA.access_token);
  if (resB.access_token) saveToken("orgB", resB.access_token);

  // Persist browser state — storageState files consumed by fixture browser.newContext()
  if (resA.access_token) {
    await saveStorageState(resA.access_token, ORG_A.slug, resA.user, AUTH_FILE_A);
  }
  if (resB.access_token) {
    await saveStorageState(resB.access_token, ORG_B.slug, resB.user, AUTH_FILE_B);
  }

  console.log(`✅ Org A: ${resA.source} | Org B: ${resB.source} | storageState saved`);
});
