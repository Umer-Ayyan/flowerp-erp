"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Shield } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { getNavForModules, INDUSTRY_LABELS, type NavItem } from "@/lib/modules";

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

  return (
    <aside
      className="w-64 flex flex-col h-screen shrink-0 overflow-hidden"
      style={{ background: "#101828" }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="h-9 w-14 rounded-lg bg-white flex items-center justify-center shrink-0 px-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-icon.png" alt="FlowERP" className="h-5 w-auto object-contain" />
          </div>
          <div>
            <p className="font-bold text-white text-base leading-none tracking-tight">Flow <span className="text-[#FF5A00]">ERP</span></p>
            <p className="text-[10px] text-gray-400 mt-0.5 tracking-wide uppercase">
              {industryLabel}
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
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "text-white bg-white/10"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                )}
                
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-[#FF5A00]"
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
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  hasActiveChild
                    ? "text-white bg-white/10"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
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
                    <div className="mt-1 ml-4 pl-3 border-l border-white/10 space-y-0.5 py-1">
                      {item.children!.map((child) => {
                        const isChildActive =
                          pathname === child.href || pathname.startsWith(child.href + "/");
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors",
                              isChildActive
                                ? "text-white bg-white/10"
                                : "text-gray-400 hover:text-white hover:bg-white/5"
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
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:bg-white/5 border border-white/10 transition-all"
          >
            <Shield className="w-3.5 h-3.5" /> Admin Console
          </Link>
        )}
        <div className="flex items-center gap-2">
          <p className="text-[10px] text-gray-500 tracking-wide">
            FlowERP v1.0 · {industryLabel}
          </p>
        </div>
      </div>
    </aside>
  );
}
