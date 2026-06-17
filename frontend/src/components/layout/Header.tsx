"use client";

import { useState, useEffect } from "react";
import { Bell, LogOut, ChevronDown, Search, ChevronRight } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { SearchModal } from "./SearchModal";
import { NotificationPanel, INITIAL_NOTIFICATIONS, type Notification } from "./NotificationPanel";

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
  const [dropdownOpen,   setDropdownOpen]   = useState(false);
  const [searchOpen,     setSearchOpen]     = useState(false);
  const [notifOpen,      setNotifOpen]      = useState(false);
  const [notifications,  setNotifications]  = useState<Notification[]>(INITIAL_NOTIFICATIONS);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markRead    = (id: number) => setNotifications(p => p.map(n => n.id === id ? { ...n, read: true } : n));
  const markAllRead = ()           => setNotifications(p => p.map(n => ({ ...n, read: true })));

  const segments = pathname.split("/").filter(Boolean);
  const crumbs   = segments.map(s => BREADCRUMBS[s] || s);
  const initials = user
    ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase()
    : 'U';

  // ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(p => !p);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <>
      <header className="h-14 bg-white/80 backdrop-blur-md border-b border-gray-100/80 flex items-center justify-between px-6 shrink-0 sticky top-0 z-30">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm">
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3 text-gray-300" />}
              <motion.span
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06, duration: 0.2 }}
                className={
                  i === crumbs.length - 1
                    ? "font-semibold text-gray-900"
                    : "text-gray-400 hover:text-gray-600 cursor-default transition-colors"
                }
              >
                {crumb}
              </motion.span>
            </span>
          ))}
        </nav>

        {/* Right */}
        <div className="flex items-center gap-2">

          {/* Search */}
          <motion.button
            onClick={() => setSearchOpen(true)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-violet-500 bg-violet-50 border border-violet-200 rounded-xl hover:bg-violet-100 hover:border-violet-300 hover:text-violet-700 transition-all duration-200"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline text-xs font-medium">Quick search…</span>
            <kbd className="hidden md:inline text-[10px] bg-violet-200/60 text-violet-500 px-1.5 py-0.5 rounded-md font-mono">⌘K</kbd>
          </motion.button>

          {/* Notifications */}
          <div className="relative">
            <motion.button
              onClick={() => { setNotifOpen(p => !p); setDropdownOpen(false); }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="relative p-2 text-violet-500 bg-violet-50 border border-violet-200 hover:bg-violet-100 hover:text-violet-700 rounded-xl transition-all duration-200"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <motion.span
                  key={unreadCount}
                  initial={{ scale: 1.4 }} animate={{ scale: 1 }}
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-[9px] text-white font-bold flex items-center justify-center ring-2 ring-white"
                >
                  {unreadCount}
                </motion.span>
              )}
            </motion.button>
            <NotificationPanel
              open={notifOpen}
              onClose={() => setNotifOpen(false)}
              notifications={notifications}
              onMarkRead={markRead}
              onMarkAllRead={markAllRead}
            />
          </div>

          {/* User menu */}
          <div className="relative">
            <motion.button
              onClick={() => { setDropdownOpen(p => !p); setNotifOpen(false); }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-gray-50 transition-all duration-200"
            >
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold shadow-md"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #a78bfa)' }}>
                {initials}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold text-gray-900 leading-none">{user?.full_name}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{user?.is_superuser ? 'Administrator' : 'User'}</p>
              </div>
              <motion.div animate={{ rotate: dropdownOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 hidden md:block" />
              </motion.div>
            </motion.button>

            <AnimatePresence>
              {dropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -8 }}
                    transition={{ type: 'spring' as const, stiffness: 400, damping: 30 }}
                    className="absolute right-0 top-full mt-2 w-56 bg-white border border-gray-100 rounded-2xl shadow-xl shadow-gray-200/60 z-20 overflow-hidden"
                  >
                    <div className="px-4 py-3.5 border-b border-gray-100"
                      style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)' }}>
                      <p className="text-sm font-bold text-gray-900">{user?.full_name}</p>
                      <p className="text-xs text-violet-500 truncate mt-0.5">{user?.email}</p>
                    </div>
                    <div className="py-1.5">
                      <button
                        onClick={() => { setDropdownOpen(false); logout(); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Search Modal — rendered outside header so it overlays everything */}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
