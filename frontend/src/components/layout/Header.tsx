"use client";

import { useState } from "react";
import { Bell, LogOut, ChevronDown, Search } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { usePathname } from "next/navigation";

const BREADCRUMBS: Record<string, string> = {
  dashboard: "Dashboard",
  inventory: "Inventory", products: "Products", stock: "Stock Levels", warehouses: "Warehouses", adjustments: "Adjustments", transfers: "Transfers",
  purchasing: "Purchasing", vendors: "Vendors", grn: "Goods Receipts", "purchase-orders": "Purchase Orders",
  sales: "Sales", orders: "Orders", invoices: "Invoices", customers: "Customers", pricelists: "Price Lists",
  distribution: "Distribution", deliveries: "Deliveries", routes: "Routes",
  finance: "Finance", accounts: "Accounts", journal: "Journal Entries", payments: "Payments", expenses: "Expenses",
  hr: "HR", employees: "Employees", attendance: "Attendance", leaves: "Leaves", payroll: "Payroll",
  reports: "Reports", settings: "Settings",
};

export function Header() {
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments.map(s => BREADCRUMBS[s] || s);

  const initials = user ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() : 'U';

  return (
    <header className="h-14 bg-white border-b border-gray-100 flex items-center justify-between px-6 shrink-0">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-gray-300">/</span>}
            <span className={i === crumbs.length - 1 ? "font-semibold text-gray-900" : "text-gray-400"}>
              {crumb}
            </span>
          </span>
        ))}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <button className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-400 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors">
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline text-xs">Search...</span>
          <kbd className="hidden md:inline text-[10px] bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded">⌘K</kbd>
        </button>

        {/* Notifications */}
        <button className="relative p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
        </button>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(p => !p)}
            className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center shrink-0">
              <span className="text-white text-xs font-bold">{initials}</span>
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-gray-900 leading-none">{user?.full_name}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{user?.is_superuser ? 'Administrator' : 'User'}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-gray-400 hidden md:block" />
          </button>

          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-gray-100 rounded-xl shadow-lg z-20 py-1 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">{user?.full_name}</p>
                  <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
