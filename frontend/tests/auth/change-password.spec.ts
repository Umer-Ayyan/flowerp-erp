/**
 * Sprint 7 P0 — Task 1
 * Regression tests for the change-password endpoint.
 * The endpoint previously crashed with AttributeError (password_hash vs hashed_password).
 *
 * Rate-limit awareness: the auth/login rule is 5/min per IP.
 * These tests reuse a single token from beforeAll (1 login total) and minimise
 * login calls to stay well within the window.
 */

import { test, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

const API_URL =
  process.env.PLAYWRIGHT_API_URL || "http://localhost:8000/api/v1";

const BASE_EMAIL    = process.env.TEST_ORG_A_EMAIL    || "qa-alpha@flowerp-test.dev";
const BASE_PASSWORD = process.env.TEST_ORG_A_PASSWORD || "QaAlpha20260101";
const TEMP_PASSWORD = "NewTemp#9876!";

// Token cache written by global.setup — use it to avoid a login call entirely when fresh.
function loadCachedToken(): string | null {
  try {
    const cache = JSON.parse(
      fs.readFileSync(path.resolve(".pw-tokens.json"), "utf8"),
    );
    return cache["orgA"] || null;
  } catch {
    return null;
  }
}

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
  // One token shared across all tests — avoids repeated login calls that burn rate limit budget.
  let sharedToken: string;

  test.beforeAll(async () => {
    // Prefer the cached registration token (no login call needed).
    const cached = loadCachedToken();
    if (cached) {
      // Verify it's still valid by probing the change-password endpoint with a bad current password.
      const probe = await changePassword(cached, "probe-check-validity", TEMP_PASSWORD);
      if (probe.status === 400) {
        // 400 = token valid, current password wrong — exactly what we want for a validity check
        sharedToken = cached;
        return;
      }
    }

    // Cached token is missing or expired — do a single login.
    const { status, body } = await login(BASE_EMAIL, BASE_PASSWORD);
    if (status !== 200) {
      throw new Error(`beforeAll login failed (${status}): ${JSON.stringify(body)}`);
    }
    sharedToken = (body as any).access_token;
  });

  test.afterAll(async () => {
    // If any test changed the password to TEMP_PASSWORD, restore it.
    // Single login attempt — not in a per-test afterEach to avoid burning rate limit budget.
    const { status, body } = await login(BASE_EMAIL, TEMP_PASSWORD);
    if (status === 200) {
      const tempToken = (body as any).access_token;
      if (tempToken) {
        await changePassword(tempToken, TEMP_PASSWORD, BASE_PASSWORD);
      }
    }
    // If status !== 200, BASE_PASSWORD is already current — nothing to restore.
  });

  test("wrong current password returns 400", async () => {
    const { status, body } = await changePassword(
      sharedToken,
      "ThisIsDefinitelyWrong!",
      TEMP_PASSWORD,
    );
    expect(status).toBe(400);
    expect(JSON.stringify(body)).toMatch(/incorrect/i);
  });

  test("correct current password changes successfully", async () => {
    const { status, body } = await changePassword(
      sharedToken,
      BASE_PASSWORD,
      TEMP_PASSWORD,
    );
    expect(status).toBe(200);
    expect((body as any).message).toMatch(/changed/i);

    // Restore immediately so subsequent tests in this describe-block still work
    const { status: loginStatus, body: loginBody } = await login(BASE_EMAIL, TEMP_PASSWORD);
    if (loginStatus === 200) {
      await changePassword((loginBody as any).access_token, TEMP_PASSWORD, BASE_PASSWORD);
    }
  });

  test("old password is rejected after change", async () => {
    const changeResult = await changePassword(sharedToken, BASE_PASSWORD, TEMP_PASSWORD);
    expect(changeResult.status).toBe(200);

    const { status } = await login(BASE_EMAIL, BASE_PASSWORD);
    expect(status).not.toBe(200);
    // afterAll will restore BASE_PASSWORD
  });

  test("new password allows login after change", async () => {
    // Only run if the previous test hasn't already changed the password.
    // Re-change if needed — sharedToken was issued with BASE_PASSWORD so it may still work.
    const changeResult = await changePassword(sharedToken, BASE_PASSWORD, TEMP_PASSWORD);
    // Accept 200 (changed now) or 400 (already changed by previous test — try login directly)
    if (changeResult.status !== 200 && changeResult.status !== 400) {
      throw new Error(`Unexpected change-password status: ${changeResult.status}`);
    }

    const { status, body } = await login(BASE_EMAIL, TEMP_PASSWORD);
    expect(status).toBe(200);
    expect((body as any).access_token).toBeTruthy();
    // afterAll will restore BASE_PASSWORD
  });
});
