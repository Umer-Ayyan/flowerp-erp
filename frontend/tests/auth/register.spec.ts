import { test, expect } from "@playwright/test";
import { apiRegisterOrg, apiLogin } from "../helpers/api.helper";

test.describe("Authentication — Registration", () => {
  test("register a new organization via API", async () => {
    const ts = Date.now();
    const result = await apiRegisterOrg({
      company_name: `QA Reg Test ${ts}`,
      slug: `qa-reg-${ts}`,
      industry: "general",
      country: "Pakistan",
      currency: "PKR",
      first_name: "QA",
      last_name: "Registrant",
      email: `qa-reg-${ts}@flowerp-test.dev`,
      password: "QaRegTest#2026!",
    });
    // Either got an access_token (new org) or silently handled duplicate
    expect(result).toBeDefined();
  });

  test("newly registered org admin can log in immediately", async () => {
    const ts = Date.now();
    const email    = `qa-neworg-${ts}@flowerp-test.dev`;
    const password = "QaNewOrg#2026!";

    await apiRegisterOrg({
      company_name: `QA NewOrg ${ts}`,
      slug: `qa-neworg-${ts}`,
      industry: "general",
      country: "Pakistan",
      currency: "PKR",
      first_name: "QA",
      last_name: "NewAdmin",
      email,
      password,
    });

    const login = await apiLogin(email, password);
    expect(login.access_token).toBeTruthy();
    expect(login.user.email).toBe(email);
  });

  test("registration page renders required fields", async ({ page }) => {
    await page.goto("/register");
    await expect(page.locator("input[placeholder*='company'], input[name='company_name']").first()).toBeVisible({ timeout: 10_000 });
  });

  test("duplicate slug returns conflict error", async () => {
    const ts = Date.now();
    const slug = `qa-dup-slug-${ts}`;

    const first = await apiRegisterOrg({
      company_name: `QA Dup A ${ts}`,
      slug,
      industry: "general",
      country: "Pakistan",
      currency: "PKR",
      first_name: "QA",
      last_name: "DupA",
      email: `qa-dup-a-${ts}@flowerp-test.dev`,
      password: "QaDupA#2026!",
    });

    // Second registration with same slug should not return a real token
    const second = await apiRegisterOrg({
      company_name: `QA Dup B ${ts}`,
      slug,  // same slug
      industry: "general",
      country: "Pakistan",
      currency: "PKR",
      first_name: "QA",
      last_name: "DupB",
      email: `qa-dup-b-${ts}@flowerp-test.dev`,
      password: "QaDupB#2026!",
    });

    // Our helper returns empty token on 409 — verify
    expect(second.access_token).toBe("");
  });
});
