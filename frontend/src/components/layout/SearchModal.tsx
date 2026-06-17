"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, LayoutDashboard, Package, ShoppingCart, Truck, DollarSign, Users, BarChart3, Settings, Boxes, ClipboardList, ArrowLeftRight, Receipt, Building2, MapPin, UserCheck, Wallet } from "lucide-react";

const ALL_PAGES = [
  { label: "Dashboard",          href: "/dashboard",                        icon: LayoutDashboard, group: "Main" },
  { label: "Products",           href: "/inventory/products",               icon: Package,         group: "Inventory" },
  { label: "Warehouses",         href: "/inventory/warehouses",             icon: Building2,       group: "Inventory" },
  { label: "Stock Levels",       href: "/inventory/stock",                  icon: ClipboardList,   group: "Inventory" },
  { label: "Adjustments",        href: "/inventory/adjustments",            icon: ClipboardList,   group: "Inventory" },
  { label: "Transfers",          href: "/inventory/transfers",              icon: ArrowLeftRight,  group: "Inventory" },
  { label: "Purchase Orders",    href: "/purchasing/purchase-orders",       icon: ClipboardList,   group: "Purchasing" },
  { label: "Goods Receipts",     href: "/purchasing/grn",                   icon: Package,         group: "Purchasing" },
  { label: "Vendors",            href: "/purchasing/vendors",               icon: Users,           group: "Purchasing" },
  { label: "Sales Orders",       href: "/sales/orders",                     icon: ShoppingCart,    group: "Sales" },
  { label: "Invoices",           href: "/sales/invoices",                   icon: Receipt,         group: "Sales" },
  { label: "Customers",          href: "/sales/customers",                  icon: Users,           group: "Sales" },
  { label: "Price Lists",        href: "/sales/pricelists",                 icon: Wallet,          group: "Sales" },
  { label: "Routes",             href: "/distribution/routes",              icon: MapPin,          group: "Distribution" },
  { label: "Deliveries",         href: "/distribution/deliveries",          icon: Truck,           group: "Distribution" },
  { label: "Chart of Accounts",  href: "/finance/accounts",                 icon: Wallet,          group: "Finance" },
  { label: "Journal Entries",    href: "/finance/journal",                  icon: ClipboardList,   group: "Finance" },
  { label: "Payments",           href: "/finance/payments",                 icon: DollarSign,      group: "Finance" },
  { label: "Expenses",           href: "/finance/expenses",                 icon: Receipt,         group: "Finance" },
  { label: "Employees",          href: "/hr/employees",                     icon: Users,           group: "HR" },
  { label: "Attendance",         href: "/hr/attendance",                    icon: UserCheck,       group: "HR" },
  { label: "Leaves",             href: "/hr/leaves",                        icon: ClipboardList,   group: "HR" },
  { label: "Payroll",            href: "/hr/payroll",                       icon: Wallet,          group: "HR" },
  { label: "Reports",            href: "/reports",                          icon: BarChart3,       group: "Main" },
  { label: "Settings",           href: "/settings",                         icon: Settings,        group: "Main" },
];

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const results = query.trim()
    ? ALL_PAGES.filter(p =>
        p.label.toLowerCase().includes(query.toLowerCase()) ||
        p.group.toLowerCase().includes(query.toLowerCase())
      )
    : ALL_PAGES.slice(0, 8);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  useEffect(() => { setSelected(0); }, [query]);

  const navigate = (href: string) => {
    router.push(href);
    onClose();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected(p => Math.min(p + 1, results.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSelected(p => Math.max(p - 1, 0)); }
    if (e.key === "Enter"  && results[selected]) navigate(results[selected].href);
    if (e.key === "Escape") onClose();
  };

  // Group results
  const grouped = results.reduce<Record<string, typeof ALL_PAGES>>((acc, item) => {
    (acc[item.group] = acc[item.group] || []).push(item);
    return acc;
  }, {});

  let flatIdx = 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -20 }}
            transition={{ type: 'spring' as const, stiffness: 420, damping: 30 }}
            className="fixed left-1/2 top-[15vh] -translate-x-1/2 w-full max-w-lg z-50"
          >
            <div className="bg-white rounded-2xl shadow-2xl shadow-black/20 overflow-hidden border border-gray-100">
              {/* Input */}
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100">
                <Search className="h-4 w-4 text-violet-500 shrink-0" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={handleKey}
                  placeholder="Search pages, modules…"
                  className="flex-1 text-sm text-gray-900 placeholder-gray-400 bg-transparent outline-none"
                />
                {query && (
                  <button onClick={() => setQuery("")} className="p-0.5 hover:bg-gray-100 rounded-md transition-colors">
                    <X className="h-3.5 w-3.5 text-gray-400" />
                  </button>
                )}
                <kbd className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded font-mono">ESC</kbd>
              </div>

              {/* Results */}
              <div className="max-h-80 overflow-y-auto py-2">
                {results.length === 0 ? (
                  <p className="text-center text-sm text-gray-400 py-8">No results for "{query}"</p>
                ) : (
                  Object.entries(grouped).map(([group, items]) => (
                    <div key={group}>
                      <p className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">{group}</p>
                      {items.map((item) => {
                        const idx = flatIdx++;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.href}
                            onClick={() => navigate(item.href)}
                            onMouseEnter={() => setSelected(idx)}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                              selected === idx ? "bg-violet-50 text-violet-700" : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              selected === idx ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-500"
                            }`}>
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <span className="font-medium">{item.label}</span>
                            {selected === idx && (
                              <span className="ml-auto text-[10px] text-violet-400 font-mono">↵ Enter</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-4 text-[10px] text-gray-400">
                <span><kbd className="bg-gray-100 px-1 py-0.5 rounded text-[9px] mr-1">↑↓</kbd>Navigate</span>
                <span><kbd className="bg-gray-100 px-1 py-0.5 rounded text-[9px] mr-1">↵</kbd>Open</span>
                <span><kbd className="bg-gray-100 px-1 py-0.5 rounded text-[9px] mr-1">ESC</kbd>Close</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
