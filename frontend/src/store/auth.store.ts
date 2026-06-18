import { create } from "zustand";
import { persist } from "zustand/middleware";
import Cookies from "js-cookie";
import { api } from "@/lib/api";

interface User {
  id: string;
  email: string;
  full_name: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  organization_id: string;
  permissions: string[];
  is_superuser: boolean;
  industry: string;
  enabled_modules: string[];
  is_platform_admin?: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string, orgSlug?: string) => Promise<void>;
  setAuth: (user: User, token: string, orgSlug?: string) => void;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

// secure flag only on HTTPS (production), not on localhost
const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,

      setAuth: (user, token, orgSlug) => {
        Cookies.set("access_token", token, { expires: 1, secure: isSecure, sameSite: "lax" });
        if (orgSlug) Cookies.set("org_slug", orgSlug, { expires: 1, sameSite: "lax" });
        set({ user, isAuthenticated: true });
      },

      login: async (email, password, orgSlug?) => {
        const { data } = await api.post("/auth/login", {
          email,
          password,
          ...(orgSlug ? { organization_slug: orgSlug } : {}),
        });

        Cookies.set("access_token", data.access_token, { expires: 1, secure: isSecure, sameSite: "lax" });
        Cookies.set("refresh_token", data.refresh_token, { expires: 30, secure: isSecure, sameSite: "lax" });
        const slug = orgSlug || data.user?.org_slug || "";
        Cookies.set("org_slug", slug, { expires: 30, sameSite: "lax" });

        // Fetch full user profile with enabled_modules + industry
        try {
          const meRes = await api.get("/auth/me", {
            headers: { Authorization: `Bearer ${data.access_token}` },
          });
          set({ user: { ...data.user, ...meRes.data }, isAuthenticated: true });
        } catch {
          set({ user: data.user, isAuthenticated: true });
        }
      },

      logout: async () => {
        const refreshToken = Cookies.get("refresh_token");
        if (refreshToken) {
          await api.post("/auth/logout", { refresh_token: refreshToken }).catch(() => {});
        }
        Cookies.remove("access_token");
        Cookies.remove("refresh_token");
        Cookies.remove("org_slug");
        set({ user: null, isAuthenticated: false });
        window.location.href = "/login";
      },

      hasPermission: (permission: string) => {
        const { user } = get();
        if (!user) return false;
        if (user.is_superuser) return true;
        return user.permissions.includes(permission);
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);
