"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";

const PLATFORM_ADMIN_EMAIL = process.env.NEXT_PUBLIC_PLATFORM_ADMIN_EMAIL || "";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { setHydrated(true); }, []);

  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (!hydrated || isLoginPage) return;
    if (!isAuthenticated) { router.replace("/admin/login"); return; }
    if (!user?.is_platform_admin) { router.replace("/admin/login"); return; }
  }, [hydrated, isAuthenticated, user, isLoginPage]);

  // Always render login page without checks
  if (isLoginPage) return <>{children}</>;

  if (!hydrated || !isAuthenticated || !user?.is_platform_admin) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#060612]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
      </div>
    );
  }

  return <>{children}</>;
}
