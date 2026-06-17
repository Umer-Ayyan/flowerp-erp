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

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) { router.replace("/login"); return; }
    // Must be superuser AND match platform admin email (if env is set)
    const emailMatch = !PLATFORM_ADMIN_EMAIL ||
      user?.email?.toLowerCase() === PLATFORM_ADMIN_EMAIL.toLowerCase();
    if (!user?.is_superuser || !emailMatch) {
      router.replace("/dashboard");
      return;
    }
  }, [hydrated, isAuthenticated, user]);

  const emailMatch = !PLATFORM_ADMIN_EMAIL ||
    user?.email?.toLowerCase() === PLATFORM_ADMIN_EMAIL.toLowerCase();

  if (!hydrated || !isAuthenticated || !user?.is_superuser || !emailMatch) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#060612]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
      </div>
    );
  }

  return <>{children}</>;
}
