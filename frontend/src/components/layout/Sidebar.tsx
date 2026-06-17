"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Package, ShoppingCart, Truck, DollarSign,
  Users, BarChart3, Settings, Zap, ChevronDown,
  ArrowLeftRight, Boxes, ClipboardList, UserCheck, Wallet,
  Receipt, MapPin, Building2, Shield,
} from "lucide-react";
import { useAuthStore } from "@/store/auth.store";

const NAV = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Inventory", icon: Boxes, href: "/inventory",
    children: [
      { label: "Products",     href: "/inventory/products",    icon: Package },
      { label: "Warehouses",   href: "/inventory/warehouses",  icon: Building2 },
      { label: "Stock Levels", href: "/inventory/stock",       icon: ClipboardList },
      { label: "Adjustments",  href: "/inventory/adjustments", icon: ClipboardList },
      { label: "Transfers",    href: "/inventory/transfers",   icon: ArrowLeftRight },
    ],
  },
  {
    label: "Purchasing", icon: Receipt, href: "/purchasing",
    children: [
      { label: "Purchase Orders", href: "/purchasing/purchase-orders", icon: ClipboardList },
      { label: "Goods Receipts",  href: "/purchasing/grn",             icon: Package },
      { label: "Vendors",         href: "/purchasing/vendors",          icon: Users },
    ],
  },
  {
    label: "Sales", icon: ShoppingCart, href: "/sales",
    children: [
      { label: "Orders",      href: "/sales/orders",     icon: ShoppingCart },
      { label: "Invoices",    href: "/sales/invoices",   icon: Receipt },
      { label: "Customers",   href: "/sales/customers",  icon: Users },
      { label: "Price Lists", href: "/sales/pricelists", icon: Wallet },
    ],
  },
  {
    label: "Distribution", icon: Truck, href: "/distribution",
    children: [
      { label: "Routes",     href: "/distribution/routes",     icon: MapPin },
      { label: "Deliveries", href: "/distribution/deliveries", icon: Truck },
    ],
  },
  {
    label: "Finance", icon: DollarSign, href: "/finance",
    children: [
      { label: "Chart of Accounts", href: "/finance/accounts",  icon: Wallet },
      { label: "Journal Entries",   href: "/finance/journal",   icon: ClipboardList },
      { label: "Payments",          href: "/finance/payments",  icon: DollarSign },
      { label: "Expenses",          href: "/finance/expenses",  icon: Receipt },
    ],
  },
  {
    label: "HR", icon: Users, href: "/hr",
    children: [
      { label: "Employees",  href: "/hr/employees",  icon: Users },
      { label: "Attendance", href: "/hr/attendance", icon: UserCheck },
      { label: "Leaves",     href: "/hr/leaves",     icon: ClipboardList },
      { label: "Payroll",    href: "/hr/payroll",    icon: Wallet },
    ],
  },
  { label: "Reports",  href: "/reports",  icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const user = useAuthStore(s => s.user);
  const [openMenus, setOpenMenus] = useState<string[]>(() =>
    NAV.filter(item => item.children?.some(c => pathname.startsWith(c.href))).map(i => i.href)
  );

  const toggle = (href: string) =>
    setOpenMenus(p => p.includes(href) ? p.filter(h => h !== href) : [...p, href]);

  return (
    <aside className="w-64 flex flex-col h-screen shrink-0 overflow-hidden"
      style={{ background: 'linear-gradient(180deg, #1e1b4b 0%, #0f0e2e 100%)' }}>

      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-lg"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-white text-base leading-none tracking-tight">FlowERP</p>
            <p className="text-[10px] text-indigo-300/70 mt-0.5 tracking-wide uppercase">Enterprise Suite</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto scrollbar-none">
        {NAV.map((item) => {
          const Icon = item.icon;
          const isOpen = openMenus.includes(item.href);
          const isActive = pathname === item.href || (!item.children && pathname === item.href);
          const hasActiveChild = item.children?.some(c => pathname.startsWith(c.href));

          if (!item.children) {
            return (
              <Link key={item.href} href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                  isActive
                    ? "text-white shadow-lg shadow-violet-900/40"
                    : "text-indigo-300/70 hover:text-white hover:bg-white/8"
                )}
                style={isActive ? { background: 'linear-gradient(135deg, #7c3aed88, #6d28d955)' } : {}}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
                {isActive && (
                  <motion.div layoutId="activeIndicator"
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400" />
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
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' as const }}
                    className="overflow-hidden"
                  >
                    <div className="mt-1 ml-4 pl-3 border-l border-indigo-500/20 space-y-0.5 py-1">
                      {item.children.map((child) => {
                        const isChildActive = pathname === child.href || pathname.startsWith(child.href + '/');
                        return (
                          <Link key={child.href} href={child.href}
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
        {user?.is_superuser && (
          <Link href="/admin"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-violet-400 hover:bg-violet-500/10 border border-violet-500/20 transition-all">
            <Shield className="w-3.5 h-3.5" /> Admin Console
          </Link>
        )}
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <p className="text-[10px] text-indigo-400/60 tracking-wide">FlowERP v1.0 · Enterprise Suite</p>
        </div>
      </div>
    </aside>
  );
}
