"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth.store";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  const isLoginPage = pathname === "/admin/login";
  const ADMIN_SECRET = "flowerp-admin-2026";

  useEffect(() => {
    // Check secret key access
    const params = new URLSearchParams(window.location.search);
    const key = params.get("key");
    const saved = Cookies.get("admin_key");
    if (key === ADMIN_SECRET) {
      Cookies.set("admin_key", ADMIN_SECRET, { expires: 0.33, secure: true, sameSite: "strict" });
    } else if (saved !== ADMIN_SECRET) {
      return;
    }

    if (isLoginPage) { setReady(true); return; }

    const token = Cookies.get("access_token");
    if (!token) { router.replace("/admin/login"); return; }

    // Verify token is platform admin
    api.get("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        if (!data.is_platform_admin) {
          router.replace("/admin/login");
          return;
        }
        useAuthStore.setState({ user: data, isAuthenticated: true });
        setReady(true);
      })
      .catch(() => {
        router.replace("/admin/login");
      });
  }, [pathname]);

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#060612]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
      </div>
    );
  }

  return <>{children}</>;
}
