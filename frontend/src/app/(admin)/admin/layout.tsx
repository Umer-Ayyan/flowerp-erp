"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";
import {
  Zap, LayoutDashboard, Building2, Users, Settings,
  Activity, LogOut, ChevronRight, Shield, Menu, ScrollText,
} from "lucide-react";

const NAV = [
  { label: "Overview",      href: "/admin",               icon: LayoutDashboard },
  { label: "Organizations", href: "/admin/organizations",  icon: Building2 },
  { label: "Users",         href: "/admin/users",          icon: Users },
  { label: "Audit Logs",    href: "/admin/audit",          icon: ScrollText },
  { label: "Activity",      href: "/admin/activity",       icon: Activity },
  { label: "System",        href: "/admin/system",         icon: Settings },
];

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Login page — no sidebar
  if (pathname === "/admin/login") return <>{children}</>;

  const handleLogout = () => { logout(); router.replace("/login"); };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="h-16 flex items-center gap-3 px-5 border-b border-white/5">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
          <Zap className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="text-sm font-extrabold text-white leading-none">FlowERP</div>
          <div className="text-[10px] text-violet-400 font-semibold mt-0.5 flex items-center gap-1">
            <Shield className="w-2.5 h-2.5" /> Super Admin
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
        {NAV.map(({ label, href, icon: Icon }) => {
          const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
          return (
            <Link key={href} href={href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group ${
                active
                  ? "bg-violet-600/20 text-violet-300 border border-violet-500/25"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}>
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-violet-400" : "text-gray-500 group-hover:text-gray-300"}`} />
              {label}
              {active && <ChevronRight className="w-3 h-3 ml-auto text-violet-400" />}
            </Link>
          );
        })}
      </nav>

      {/* Go to ERP */}
      <div className="px-3 mb-3">
        <Link href="/dashboard"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-all">
          <ChevronRight className="w-3.5 h-3.5 rotate-180" /> Back to ERP
        </Link>
      </div>

      {/* User */}
      <div className="border-t border-white/5 p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-xs font-bold text-violet-400">
            {user?.first_name?.[0]}{user?.last_name?.[0]}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.full_name || user?.email}</p>
            <p className="text-xs text-violet-400">Super Admin</p>
          </div>
        </div>
        <button onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-gray-500 hover:text-red-400 hover:bg-red-500/5 transition-all">
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#07070f] text-white overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-56 shrink-0 flex-col bg-[#0c0c1a] border-r border-white/5">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-56 flex flex-col bg-[#0c0c1a] border-r border-white/5 h-full z-10">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-14 border-b border-white/5 flex items-center gap-4 px-6 bg-[#07070f]/80 backdrop-blur-sm shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-400 hover:text-white">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-violet-400" />
            <span className="text-sm font-semibold text-white">Admin Console</span>
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs text-gray-600">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Platform Live
          </div>
        </header>

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
