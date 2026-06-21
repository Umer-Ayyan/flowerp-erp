"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { LogOut, Zap, FileText, ShoppingCart, LayoutDashboard } from "lucide-react";
import Cookies from "js-cookie";
import { portalApi } from "@/lib/portal-api";

interface CustomerInfo {
  name: string;
  email: string;
}

const PUBLIC_PATHS = ["/portal/login", "/portal/register"];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [orgName, setOrgName] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const isPublicPage = PUBLIC_PATHS.some((p) => pathname?.startsWith(p));

  useEffect(() => {
    setHydrated(true);
    // Load customer info from cookie/localStorage
    const saved = localStorage.getItem("portal_customer");
    const savedOrg = localStorage.getItem("portal_org_name");
    if (saved) setCustomer(JSON.parse(saved));
    if (savedOrg) setOrgName(savedOrg);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const token = Cookies.get("portal_token");
    if (!token && !isPublicPage) {
      router.replace("/portal/login");
    }
  }, [hydrated, isPublicPage, router]);

  const handleLogout = async () => {
    try {
      await portalApi.post("/portal/logout");
    } catch {
      // ignore
    }
    Cookies.remove("portal_token");
    localStorage.removeItem("portal_customer");
    localStorage.removeItem("portal_org_name");
    localStorage.removeItem("portal_org_slug");
    router.replace("/portal/login");
  };

  if (isPublicPage) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo + Org */}
            <div className="flex items-center gap-3">
              <Link href="/portal/dashboard" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <span className="font-bold text-gray-900 text-lg">FlowERP</span>
              </Link>
              {orgName && (
                <>
                  <span className="text-gray-300">/</span>
                  <span className="text-sm text-gray-600 font-medium">{orgName}</span>
                </>
              )}
            </div>

            {/* Nav links */}
            <nav className="hidden sm:flex items-center gap-1">
              <NavLink href="/portal/dashboard" icon={<LayoutDashboard className="w-4 h-4" />} label="Dashboard" active={pathname === "/portal/dashboard"} />
              <NavLink href="/portal/invoices" icon={<FileText className="w-4 h-4" />} label="Invoices" active={pathname?.startsWith("/portal/invoices") ?? false} />
              <NavLink href="/portal/orders" icon={<ShoppingCart className="w-4 h-4" />} label="Orders" active={pathname?.startsWith("/portal/orders") ?? false} />
            </nav>

            {/* User + Logout */}
            <div className="flex items-center gap-3">
              {customer && (
                <div className="hidden sm:block text-right">
                  <p className="text-sm font-medium text-gray-900">{customer.name}</p>
                  <p className="text-xs text-gray-500">{customer.email}</p>
                </div>
              )}
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-red-600 transition-colors px-3 py-2 rounded-lg hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="sm:hidden border-t border-gray-100 px-4 py-2 flex gap-2">
          <NavLink href="/portal/dashboard" icon={<LayoutDashboard className="w-4 h-4" />} label="Dashboard" active={pathname === "/portal/dashboard"} />
          <NavLink href="/portal/invoices" icon={<FileText className="w-4 h-4" />} label="Invoices" active={pathname?.startsWith("/portal/invoices") ?? false} />
          <NavLink href="/portal/orders" icon={<ShoppingCart className="w-4 h-4" />} label="Orders" active={pathname?.startsWith("/portal/orders") ?? false} />
        </div>
      </header>

      {/* Page content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}

function NavLink({
  href,
  icon,
  label,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-violet-50 text-violet-700"
          : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}
