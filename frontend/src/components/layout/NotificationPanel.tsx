"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Bell, ShoppingCart, Package, AlertTriangle, CheckCircle, X } from "lucide-react";

export interface Notification {
  id: number;
  type: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  icon: any;
  color: string;
}

export const INITIAL_NOTIFICATIONS: Notification[] = [
  { id: 1, type: "order",   title: "New Sales Order",       body: "SO-2025-0042 placed by Ahmed Traders",  time: "2 min ago",  read: false, icon: ShoppingCart,  color: "text-violet-600 bg-violet-50"  },
  { id: 2, type: "stock",   title: "Low Stock Alert",       body: "Surf Excel 1kg — only 5 units left",    time: "15 min ago", read: false, icon: AlertTriangle, color: "text-orange-500 bg-orange-50"  },
  { id: 3, type: "stock",   title: "Low Stock Alert",       body: "Ariel 500g — only 3 units remaining",  time: "1 hr ago",   read: false, icon: AlertTriangle, color: "text-orange-500 bg-orange-50"  },
  { id: 4, type: "grn",     title: "GRN Received",          body: "GRN-2025-0018 from Unilever confirmed", time: "3 hr ago",   read: true,  icon: Package,       color: "text-emerald-600 bg-emerald-50" },
  { id: 5, type: "invoice", title: "Invoice Paid",          body: "INV-2025-0031 — PKR 45,200 received",  time: "Yesterday",  read: true,  icon: CheckCircle,   color: "text-blue-600 bg-blue-50"       },
];

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  notifications: Notification[];
  onMarkAllRead: () => void;
  onMarkRead: (id: number) => void;
}

export function NotificationPanel({ open, onClose, notifications, onMarkAllRead, onMarkRead }: NotificationPanelProps) {
  const unread = notifications.filter(n => !n.read).length;

  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ type: 'spring' as const, stiffness: 420, damping: 30 }}
            className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl shadow-gray-200/60 border border-gray-100 z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100"
              style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)' }}>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-violet-600" />
                <span className="font-bold text-gray-900 text-sm">Notifications</span>
                {unread > 0 && (
                  <span className="bg-violet-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{unread}</span>
                )}
              </div>
              <button onClick={onClose} className="p-1 hover:bg-white/60 rounded-lg transition-colors">
                <X className="h-3.5 w-3.5 text-gray-400" />
              </button>
            </div>

            {/* List */}
            <div className="max-h-96 overflow-y-auto divide-y divide-gray-50">
              {notifications.length === 0 ? (
                <div className="py-10 text-center">
                  <Bell className="h-8 w-8 text-gray-200 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No notifications</p>
                </div>
              ) : notifications.map((n, i) => {
                const Icon = n.icon;
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => onMarkRead(n.id)}
                    className={`flex gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 ${!n.read ? 'bg-violet-50/40' : ''}`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${n.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-gray-900 truncate">{n.title}</p>
                        {!n.read && <span className="w-1.5 h-1.5 bg-violet-500 rounded-full shrink-0" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{n.body}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{n.time}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Footer */}
            {unread > 0 && (
              <div className="px-4 py-2.5 border-t border-gray-100 text-center">
                <button onClick={onMarkAllRead}
                  className="text-xs text-violet-600 font-semibold hover:text-violet-700 transition-colors">
                  Mark all as read
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
