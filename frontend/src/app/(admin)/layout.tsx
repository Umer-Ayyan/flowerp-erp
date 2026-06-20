"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import { api } from "@/lib/api";
import Cookies from "js-cookie";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setAuth);
  const [checked, setChecked] = useState(false);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) { setChecked(true); return; }

    const verify = async () => {
      const token = Cookies.get("access_token");
      if (!token) { router.replace("/admin/login"); return; }

      try {
        // Always re-fetch /auth/me to get fresh is_platform_admin
        const { data } = await api.get("/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!data.is_platform_admin) {
          router.replace("/admin/login");
          return;
        }
        // Update store with fresh data
        useAuthStore.setState({ user: { ...user, ...data }, isAuthenticated: true });
        setChecked(true);
      } catch {
        router.replace("/admin/login");
      }
    };

    verify();
  }, [pathname]);

  if (isLoginPage) return <>{children}</>;

  if (!checked) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#060612]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
      </div>
    );
  }

  return <>{children}</>;
}
