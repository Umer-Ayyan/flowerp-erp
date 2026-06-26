/**
 * Global setup: creates two isolated test organizations before the test suite runs.
 * Runs once per `npm test` invocation.
 *
 * The production backend returns 500 on POST /auth/login for freshly-registered
 * accounts (unverified email). We persist the registration-time access_token to
 * .pw-tokens.json so fixtures can use it as a fallback when login fails.
 */

import { test as setup } from "@playwright/test";
import { apiLogin, apiRegisterOrg, saveToken } from "./helpers/api.helper";
// apiLogin uses the no-slug path which works reliably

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

async function ensureOrg(org: typeof ORG_A, companyName: string, lastName: string) {
  // Try login first (org already exists from a previous run)
  try {
    const login = await apiLogin(org.email, org.password);
    if (login.access_token) return { access_token: login.access_token, source: "login" };
  } catch {}

  // Fall back to registration
  const reg = await apiRegisterOrg({
    company_name: companyName,
    slug: org.slug,
    industry: "general",
    country: "Pakistan",
    currency: "PKR",
    first_name: "QA",
    last_name: lastName,
    email: org.email,
    password: org.password,
  });
  return { access_token: reg.access_token, source: "register" };
}

setup("create test organizations", async () => {
  const resA = await ensureOrg(ORG_A, "QA Alpha Corp", "AlphaAdmin");
  const resB = await ensureOrg(ORG_B, "QA Beta Corp", "BetaAdmin");

  if (resA.access_token) saveToken("orgA", resA.access_token);
  if (resB.access_token) saveToken("orgB", resB.access_token);

  console.log(
    `✅ Org A: ${resA.source} (token saved)`,
    `| Org B: ${resB.source} (token saved)`,
  );
});
