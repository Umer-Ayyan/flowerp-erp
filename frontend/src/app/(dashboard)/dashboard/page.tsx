'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { ShoppingCart, Package, Users, TrendingUp, DollarSign, AlertTriangle, Truck, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

function StatCard({ title, value, sub, icon: Icon, color, href }: any) {
  return (
    <Link href={href || '#'} className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow block">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2.5 rounded-lg ${color}`}><Icon className="h-5 w-5 text-white" /></div>
        <ArrowUpRight className="h-4 w-4 text-gray-300" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm font-medium text-gray-500 mt-0.5">{title}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </Link>
  );
}

export default function DashboardPage() {
  const user = useAuthStore(s => s.user);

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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'}, {user?.first_name} 👋</h1>
        <p className="text-gray-500 text-sm mt-1">{new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Today's Sales" value={formatCurrency(s.today_sales || 0)} sub={`${s.today_orders || 0} orders`} icon={TrendingUp} color="bg-blue-500" href="/sales/orders" />
        <StatCard title="Monthly Revenue" value={formatCurrency(s.monthly_revenue || 0)} sub="This month" icon={DollarSign} color="bg-green-500" href="/reports" />
        <StatCard title="Total Customers" value={(s.total_customers || 0).toLocaleString()} sub={`${s.new_customers_month || 0} new this month`} icon={Users} color="bg-purple-500" href="/sales/customers" />
        <StatCard title="Active Products" value={(s.total_products || 0).toLocaleString()} sub={`${s.low_stock_count || 0} low stock`} icon={Package} color="bg-orange-500" href="/inventory/products" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Pending Orders" value={s.pending_orders || 0} sub="Awaiting processing" icon={ShoppingCart} color="bg-yellow-500" href="/sales/orders" />
        <StatCard title="Open POs" value={s.open_purchase_orders || 0} sub="Purchase orders" icon={Truck} color="bg-indigo-500" href="/purchasing/purchase-orders" />
        <StatCard title="Overdue Payments" value={formatCurrency(s.overdue_payments || 0)} sub="Receivables" icon={AlertTriangle} color="bg-red-500" href="/finance/payments" />
        <StatCard title="Total Employees" value={s.total_employees || 0} sub="Active staff" icon={Users} color="bg-teal-500" href="/hr/employees" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-gray-900">Recent Orders</h2>
            <Link href="/sales/orders" className="text-xs text-blue-600 hover:text-blue-700 font-medium">View all →</Link>
          </div>
          {(recentOrders?.items || []).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No orders yet</p>
          ) : (
            <div className="space-y-3">
              {(recentOrders?.items || []).map((o: any) => (
                <Link key={o.id} href={`/sales/orders/${o.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{o.order_number}</p>
                    <p className="text-xs text-gray-400">{o.customer?.name || '—'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(o.total_amount)}</p>
                    <span className={`text-xs capitalize px-2 py-0.5 rounded-full ${
                      o.status === 'delivered' ? 'bg-green-100 text-green-700' :
                      o.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                      o.status === 'confirmed' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                    }`}>{o.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-gray-900">Low Stock Alert</h2>
            <Link href="/inventory/stock" className="text-xs text-blue-600 hover:text-blue-700 font-medium">View all →</Link>
          </div>
          {(lowStock?.items || []).length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">All stock levels OK ✓</p>
          ) : (
            <div className="space-y-3">
              {(lowStock?.items || []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-red-50">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.product?.name || s.product_name || '—'}</p>
                    <p className="text-xs text-gray-500">{s.warehouse?.name || '—'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-red-600">{s.quantity_on_hand} left</p>
                    <p className="text-xs text-gray-400">Min: {s.reorder_point || 0}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
