"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Package, ShoppingCart, Truck, DollarSign,
  Users, BarChart3, Settings, Building2, ArrowLeftRight, FileText,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Inventory", href: "/inventory", icon: Package,
    children: [
      { label: "Products", href: "/inventory/products" },
      { label: "Warehouses", href: "/inventory/warehouses" },
      { label: "Stock Levels", href: "/inventory/stock" },
      { label: "Adjustments", href: "/inventory/adjustments" },
      { label: "Transfers", href: "/inventory/transfers" },
    ]
  },
  { label: "Purchasing", href: "/purchasing", icon: ArrowLeftRight,
    children: [
      { label: "Purchase Orders", href: "/purchasing/purchase-orders" },
      { label: "Goods Receipts", href: "/purchasing/grn" },
      { label: "Vendors", href: "/purchasing/vendors" },
    ]
  },
  { label: "Sales", href: "/sales", icon: ShoppingCart,
    children: [
      { label: "Orders", href: "/sales/orders" },
      { label: "Invoices", href: "/sales/invoices" },
      { label: "Customers", href: "/sales/customers" },
      { label: "Price Lists", href: "/sales/pricelists" },
    ]
  },
  { label: "Distribution", href: "/distribution", icon: Truck,
    children: [
      { label: "Routes", href: "/distribution/routes" },
      { label: "Deliveries", href: "/distribution/deliveries" },
    ]
  },
  { label: "Finance", href: "/finance", icon: DollarSign,
    children: [
      { label: "Accounts", href: "/finance/accounts" },
      { label: "Journal Entries", href: "/finance/journal" },
      { label: "Payments", href: "/finance/payments" },
      { label: "Expenses", href: "/finance/expenses" },
      { label: "Reports", href: "/finance/reports" },
    ]
  },
  { label: "HR", href: "/hr", icon: Users,
    children: [
      { label: "Employees", href: "/hr/employees" },
      { label: "Attendance", href: "/hr/attendance" },
      { label: "Leaves", href: "/hr/leaves" },
      { label: "Payroll", href: "/hr/payroll" },
    ]
  },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col h-screen overflow-y-auto">
      <div className="p-4 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-blue-400" />
          <span className="font-bold text-lg">FlowERP</span>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);

          return (
            <div key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-gray-300 hover:bg-gray-800 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {item.label}
              </Link>

              {item.children && isActive && (
                <div className="ml-7 mt-1 space-y-1">
                  {item.children.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      className={cn(
                        "block px-3 py-1.5 rounded-lg text-xs transition-colors",
                        pathname === child.href
                          ? "bg-blue-500 text-white"
                          : "text-gray-400 hover:bg-gray-800 hover:text-white"
                      )}
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
