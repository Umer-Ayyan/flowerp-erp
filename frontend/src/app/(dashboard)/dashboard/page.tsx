'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { motion, type Variants } from 'framer-motion';
import { StatCard } from '@/components/ui/StatCard';
import {
  ShoppingCart, Package, Users, TrendingUp,
  DollarSign, AlertTriangle, Truck, Clock,
} from 'lucide-react';
import Link from 'next/link';

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
};

export default function DashboardPage() {
  const user = useAuthStore(s => s.user);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get('/reporting/dashboard').then(r => r.data),
    refetchInterval: 60000,
  });

  const { data: recentOrders } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => api.get('/sales/orders?page_size=5&page=1').then(r => r.data),
  });

  const { data: lowStock } = useQuery({
    queryKey: ['low-stock'],
    queryFn: () => api.get('/inventory/stock?low_stock=true&page_size=5').then(r => r.data),
  });

  const s = stats || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 className="text-2xl font-bold text-gray-900">
          {greeting}, {user?.first_name} 👋
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          {new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </motion.div>

      {/* Primary KPI Cards */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
      >
        <motion.div variants={item}>
          <StatCard
            title="Today's Sales"
            value={s.today_sales || 0}
            prefix="PKR "
            decimals={0}
            sub={`${s.today_orders || 0} orders today`}
            icon={<TrendingUp className="h-5 w-5 text-white" />}
            color="bg-blue-500"
            glowColor="#3b82f6"
            href="/sales/orders"
            trend={s.sales_growth}
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Monthly Revenue"
            value={s.monthly_revenue || 0}
            prefix="PKR "
            decimals={0}
            sub="This month"
            icon={<DollarSign className="h-5 w-5 text-white" />}
            color="bg-emerald-500"
            glowColor="#10b981"
            href="/reports"
            trend={s.revenue_growth}
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Total Customers"
            value={s.total_customers || 0}
            sub={`${s.new_customers_month || 0} new this month`}
            icon={<Users className="h-5 w-5 text-white" />}
            color="bg-violet-500"
            glowColor="#8b5cf6"
            href="/sales/customers"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Active Products"
            value={s.total_products || 0}
            sub={`${s.low_stock_count || 0} low stock`}
            icon={<Package className="h-5 w-5 text-white" />}
            color="bg-orange-500"
            glowColor="#f97316"
            href="/inventory/products"
          />
        </motion.div>
      </motion.div>

      {/* Secondary KPI Cards */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
      >
        <motion.div variants={item}>
          <StatCard
            title="Pending Orders"
            value={s.pending_orders || 0}
            sub="Awaiting processing"
            icon={<ShoppingCart className="h-5 w-5 text-white" />}
            color="bg-amber-500"
            glowColor="#f59e0b"
            href="/sales/orders"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Open POs"
            value={s.open_purchase_orders || 0}
            sub="Purchase orders"
            icon={<Truck className="h-5 w-5 text-white" />}
            color="bg-indigo-500"
            glowColor="#6366f1"
            href="/purchasing/purchase-orders"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Overdue Payments"
            value={s.overdue_payments || 0}
            prefix="PKR "
            decimals={0}
            sub="Receivables"
            icon={<AlertTriangle className="h-5 w-5 text-white" />}
            color="bg-red-500"
            glowColor="#ef4444"
            href="/finance/payments"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Total Employees"
            value={s.total_employees || 0}
            sub="Active staff"
            icon={<Users className="h-5 w-5 text-white" />}
            color="bg-teal-500"
            glowColor="#14b8a6"
            href="/hr/employees"
          />
        </motion.div>
      </motion.div>

      {/* Bottom panels */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {/* Recent Orders */}
        <motion.div variants={item} className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-gray-900">Recent Orders</h2>
            <Link href="/sales/orders" className="text-xs text-violet-600 hover:text-blue-700 font-medium">View all →</Link>
          </div>
          {(recentOrders?.items || []).length === 0 ? (
            <div className="text-center py-10">
              <Clock className="h-8 w-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No orders yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(recentOrders?.items || []).map((o: any, i: number) => (
                <motion.div
                  key={o.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link href={`/sales/orders/${o.id}`}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                    <div>
                      <p className="text-sm font-medium text-gray-900 group-hover:text-violet-600 transition-colors">
                        {o.order_number}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{o.customer?.name || '—'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">
                        PKR {Number(o.total_amount || 0).toLocaleString()}
                      </p>
                      <span className={`text-xs capitalize px-2 py-0.5 rounded-full font-medium ${
                        o.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' :
                        o.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                        o.status === 'confirmed' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>{o.status}</span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Low Stock */}
        <motion.div variants={item} className="bg-white rounded-2xl border border-gray-100 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-gray-900">Low Stock Alert</h2>
            <Link href="/inventory/stock" className="text-xs text-violet-600 hover:text-blue-700 font-medium">View all →</Link>
          </div>
          {(lowStock?.items || []).length === 0 ? (
            <div className="text-center py-10">
              <Package className="h-8 w-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-emerald-500 font-medium">All stock levels OK ✓</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(lowStock?.items || []).map((item: any, i: number) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between p-3 rounded-xl bg-red-50/60 border border-red-100"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.product?.name || item.product_name || '—'}</p>
                    <p className="text-xs text-gray-500">{item.warehouse?.name || '—'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-red-600">{item.quantity_on_hand} left</p>
                    <p className="text-xs text-gray-400">Min: {item.reorder_point || 0}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
