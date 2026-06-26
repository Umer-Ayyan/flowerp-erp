/**
 * Browser-level auth helpers for Playwright tests.
 * Injects cookies directly so tests skip the login UI flow.
 */

import { BrowserContext, Page } from "@playwright/test";
import { apiLogin } from "./api.helper";

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  orgSlug: string;
  user: any;
}

/** Login via API and inject tokens as cookies into the browser context. */
export async function loginAs(
  context: BrowserContext,
  email: string,
  password: string,
  orgSlug: string
): Promise<AuthSession> {
  const data = await apiLogin(email, password);

  const isSecure = false; // always false in test env (localhost)

  await context.addCookies([
    {
      name: "access_token",
      value: data.access_token,
      domain: "localhost",
      path: "/",
      httpOnly: false,
      secure: isSecure,
      sameSite: "Lax",
    },
    {
      name: "refresh_token",
      value: data.refresh_token,
      domain: "localhost",
      path: "/",
      httpOnly: false,
      secure: isSecure,
      sameSite: "Lax",
    },
    {
      name: "org_slug",
      value: orgSlug,
      domain: "localhost",
      path: "/",
      httpOnly: false,
      secure: isSecure,
      sameSite: "Lax",
    },
  ]);

  // Seed Zustand persisted auth state so the frontend doesn't re-redirect
  await context.addInitScript(
    ({ user }) => {
      localStorage.setItem(
        "auth-storage",
        JSON.stringify({ state: { user, isAuthenticated: true }, version: 0 })
      );
    },
    { user: data.user }
  );

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    orgSlug,
    user: data.user,
  };
}

/** Navigate to a protected route, asserting no redirect back to /login. */
export async function gotoProtected(page: Page, path: string) {
  await page.goto(path);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 10_000,
  });
}
