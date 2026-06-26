/**
 * Sprint 7 P0 — Task 1
 * Regression tests for the change-password endpoint.
 * The endpoint previously crashed with AttributeError (password_hash vs hashed_password).
 */

import { test, expect } from "@playwright/test";

const API_URL =
  process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";

const BASE_EMAIL    = process.env.TEST_ORG_A_EMAIL    || "qa-alpha@flowerp-test.dev";
const BASE_PASSWORD = process.env.TEST_ORG_A_PASSWORD || "QaAlpha#2026!";

async function login(email: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { status: res.status, body: res.ok ? await res.json() : await res.text() };
}

async function changePassword(token: string, currentPassword: string, newPassword: string) {
  const res = await fetch(`${API_URL}/auth/change-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
  return { status: res.status, body: res.ok ? await res.json() : await res.text() };
}

test.describe("Auth — Change Password", () => {
  // Each test gets a fresh login to avoid token interference.
  // We track any temporary password so we can restore in afterEach.
  let tokenForTest: string;
  const TEMP_PASSWORD = "NewTemp#9876!";

  test.beforeEach(async () => {
    const { status, body } = await login(BASE_EMAIL, BASE_PASSWORD);
    if (status !== 200) {
      // If the base password was changed in a previous run, log the issue
      test.skip(status !== 200, `Pre-test login failed (${status}): ${JSON.stringify(body)}`);
    }
    tokenForTest = (body as any).access_token;
  });

  test.afterEach(async () => {
    // Restore base password if a test changed it, so subsequent tests can log in
    // Try TEMP_PASSWORD → BASE_PASSWORD; ignore errors (if no change was made this 404s fine)
    const { status: s1 } = await login(BASE_EMAIL, TEMP_PASSWORD);
    if (s1 === 200) {
      const { body: loginBody } = await login(BASE_EMAIL, TEMP_PASSWORD);
      const tempToken = (loginBody as any).access_token;
      if (tempToken) {
        await changePassword(tempToken, TEMP_PASSWORD, BASE_PASSWORD);
      }
    }
  });

  test("wrong current password returns 400", async () => {
    const { status, body } = await changePassword(
      tokenForTest,
      "ThisIsDefinitelyWrong!",
      TEMP_PASSWORD,
    );
    expect(status).toBe(400);
    expect(JSON.stringify(body)).toMatch(/incorrect/i);
  });

  test("correct current password changes successfully", async () => {
    const { status, body } = await changePassword(
      tokenForTest,
      BASE_PASSWORD,
      TEMP_PASSWORD,
    );
    expect(status).toBe(200);
    expect((body as any).message).toMatch(/changed/i);
  });

  test("old password is rejected after change", async () => {
    // Change to TEMP_PASSWORD
    const changeResult = await changePassword(tokenForTest, BASE_PASSWORD, TEMP_PASSWORD);
    expect(changeResult.status).toBe(200);

    // Attempt to log in with the old password — must fail
    const { status } = await login(BASE_EMAIL, BASE_PASSWORD);
    expect(status).not.toBe(200);
  });

  test("new password allows login after change", async () => {
    // Change to TEMP_PASSWORD
    const changeResult = await changePassword(tokenForTest, BASE_PASSWORD, TEMP_PASSWORD);
    expect(changeResult.status).toBe(200);

    // Log in with new password — must succeed
    const { status, body } = await login(BASE_EMAIL, TEMP_PASSWORD);
    expect(status).toBe(200);
    expect((body as any).access_token).toBeTruthy();
  });
});
