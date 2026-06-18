"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Zap, Shield } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { getNavForModules, INDUSTRY_LABELS, INDUSTRY_ICONS, type NavItem } from "@/lib/modules";

export function Sidebar() {
  const pathname  = usePathname();
  const user      = useAuthStore((s) => s.user);

  const enabledModules = user?.enabled_modules ?? [];
  const nav = getNavForModules(enabledModules);

  const [openMenus, setOpenMenus] = useState<string[]>(() =>
    nav.filter((item) => item.children?.some((c) => pathname.startsWith(c.href))).map((i) => i.href)
  );

  const toggle = (href: string) =>
    setOpenMenus((p) => p.includes(href) ? p.filter((h) => h !== href) : [...p, href]);

  const industry = (user?.industry ?? "general") as keyof typeof INDUSTRY_LABELS;
  const industryLabel = INDUSTRY_LABELS[industry] ?? "General";
  const industryIcon  = INDUSTRY_ICONS[industry]  ?? "🏢";

  return (
    <aside
      className="w-64 flex flex-col h-screen shrink-0 overflow-hidden"
      style={{ background: "linear-gradient(180deg, #1e1b4b 0%, #0f0e2e 100%)" }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-lg"
            style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}
          >
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-white text-base leading-none tracking-tight">FlowERP</p>
            <p className="text-[10px] text-indigo-300/70 mt-0.5 tracking-wide uppercase">
              {industryIcon} {industryLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto scrollbar-none">
        {nav.map((item: NavItem) => {
          const Icon        = item.icon;
          const isOpen      = openMenus.includes(item.href);
          const isActive    = pathname === item.href;
          const hasActiveChild = item.children?.some((c) => pathname.startsWith(c.href));

          if (!item.children) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                  isActive
                    ? "text-white shadow-lg shadow-violet-900/40"
                    : "text-indigo-300/70 hover:text-white hover:bg-white/8"
                )}
                style={isActive ? { background: "linear-gradient(135deg, #7c3aed88, #6d28d955)" } : {}}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400"
                  />
                )}
              </Link>
            );
          }

          return (
            <div key={item.href}>
              <button
                onClick={() => toggle(item.href)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                  hasActiveChild
                    ? "text-white bg-white/10"
                    : "text-indigo-300/70 hover:text-white hover:bg-white/8"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronDown className="h-3.5 w-3.5 opacity-50" />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" as const }}
                    className="overflow-hidden"
                  >
                    <div className="mt-1 ml-4 pl-3 border-l border-indigo-500/20 space-y-0.5 py-1">
                      {item.children!.map((child) => {
                        const isChildActive =
                          pathname === child.href || pathname.startsWith(child.href + "/");
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200",
                              isChildActive
                                ? "text-white bg-violet-600/60 shadow-sm"
                                : "text-indigo-300/60 hover:text-white hover:bg-white/8"
                            )}
                          >
                            <child.icon className="h-3.5 w-3.5 shrink-0" />
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-4 py-3 border-t border-white/10 space-y-2">
        {user?.is_platform_admin && (
          <Link
            href="/admin"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-violet-400 hover:bg-violet-500/10 border border-violet-500/20 transition-all"
          >
            <Shield className="w-3.5 h-3.5" /> Admin Console
          </Link>
        )}
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <p className="text-[10px] text-indigo-400/60 tracking-wide">
            FlowERP v1.0 · {industryLabel}
          </p>
        </div>
      </div>
    </aside>
  );
}
