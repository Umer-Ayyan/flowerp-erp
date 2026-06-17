"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Package, ShoppingCart, Truck, DollarSign,
  Users, BarChart3, Settings, Zap, ChevronDown, ChevronRight,
  ArrowLeftRight, Boxes, ClipboardList, UserCheck, Wallet,
} from "lucide-react";

const NAV = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Inventory", icon: Package, href: "/inventory",
    children: [
      { label: "Products", href: "/inventory/products", icon: Boxes },
      { label: "Warehouses", href: "/inventory/warehouses", icon: Package },
      { label: "Stock Levels", href: "/inventory/stock", icon: ClipboardList },
      { label: "Adjustments", href: "/inventory/adjustments", icon: ClipboardList },
      { label: "Transfers", href: "/inventory/transfers", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Purchasing", icon: ArrowLeftRight, href: "/purchasing",
    children: [
      { label: "Purchase Orders", href: "/purchasing/purchase-orders", icon: ClipboardList },
      { label: "Goods Receipts", href: "/purchasing/grn", icon: Package },
      { label: "Vendors", href: "/purchasing/vendors", icon: Users },
    ],
  },
  {
    label: "Sales", icon: ShoppingCart, href: "/sales",
    children: [
      { label: "Orders", href: "/sales/orders", icon: ShoppingCart },
      { label: "Invoices", href: "/sales/invoices", icon: ClipboardList },
      { label: "Customers", href: "/sales/customers", icon: Users },
      { label: "Price Lists", href: "/sales/pricelists", icon: Wallet },
    ],
  },
  {
    label: "Distribution", icon: Truck, href: "/distribution",
    children: [
      { label: "Routes", href: "/distribution/routes", icon: Truck },
      { label: "Deliveries", href: "/distribution/deliveries", icon: Truck },
    ],
  },
  {
    label: "Finance", icon: DollarSign, href: "/finance",
    children: [
      { label: "Accounts", href: "/finance/accounts", icon: Wallet },
      { label: "Journal Entries", href: "/finance/journal", icon: ClipboardList },
      { label: "Payments", href: "/finance/payments", icon: DollarSign },
      { label: "Expenses", href: "/finance/expenses", icon: Wallet },
    ],
  },
  {
    label: "HR", icon: Users, href: "/hr",
    children: [
      { label: "Employees", href: "/hr/employees", icon: Users },
      { label: "Attendance", href: "/hr/attendance", icon: UserCheck },
      { label: "Leaves", href: "/hr/leaves", icon: ClipboardList },
      { label: "Payroll", href: "/hr/payroll", icon: Wallet },
    ],
  },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [openMenus, setOpenMenus] = useState<string[]>(() => {
    return NAV.filter(item => item.children?.some(c => pathname.startsWith(c.href))).map(i => i.href);
  });

  const toggle = (href: string) => setOpenMenus(p => p.includes(href) ? p.filter(h => h !== href) : [...p, href]);

  return (
    <aside className="w-60 bg-[#0f172a] text-white flex flex-col h-screen overflow-y-auto shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shrink-0">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm text-white leading-none">FlowERP</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Enterprise Suite</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map((item) => {
          const Icon = item.icon;
          const isOpen = openMenus.includes(item.href);
          const isActive = pathname === item.href || (!item.children && pathname.startsWith(item.href));
          const hasActiveChild = item.children?.some(c => pathname.startsWith(c.href));

          if (!item.children) {
            return (
              <Link key={item.href} href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all",
                  isActive ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-white/8"
                )}>
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          }

          return (
            <div key={item.href}>
              <button
                onClick={() => toggle(item.href)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all",
                  hasActiveChild ? "text-white bg-white/10" : "text-slate-400 hover:text-white hover:bg-white/8"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {isOpen ? <ChevronDown className="h-3.5 w-3.5 opacity-60" /> : <ChevronRight className="h-3.5 w-3.5 opacity-40" />}
              </button>

              {isOpen && (
                <div className="mt-0.5 ml-4 pl-3 border-l border-white/10 space-y-0.5 py-1">
                  {item.children.map((child) => {
                    const isChildActive = pathname === child.href || pathname.startsWith(child.href + '/');
                    return (
                      <Link key={child.href} href={child.href}
                        className={cn(
                          "block px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                          isChildActive ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-white/8"
                        )}>
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-3 border-t border-white/10">
        <p className="text-[10px] text-slate-500 text-center">FlowERP v1.0 · FMCG Suite</p>
      </div>
    </aside>
  );
}
