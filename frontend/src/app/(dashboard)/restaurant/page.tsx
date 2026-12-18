'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { UtensilsCrossed, TableProperties, ClipboardList, ChefHat, TrendingUp, DollarSign } from 'lucide-react';
import Link from 'next/link';

export default function RestaurantDashboard() {
  const { data: orders } = useQuery({
    queryKey: ['restaurant-orders-all'],
    queryFn: () => api.get('/restaurant/orders?limit=100').then(r => r.data),
  });
  const { data: tables } = useQuery({
    queryKey: ['restaurant-tables'],
    queryFn: () => api.get('/restaurant/tables').then(r => r.data),
  });
  const { data: summary } = useQuery({
    queryKey: ['restaurant-summary'],
    queryFn: () => api.get('/restaurant/reports/summary?days=1').then(r => r.data),
  });

  const orderList = orders || [];
  const tableList = tables || [];

  const active = orderList.filter((o: any) => ['confirmed', 'preparing', 'ready'].includes(o.status)).length;
  const occupied = tableList.filter((t: any) => t.status === 'occupied').length;
  const available = tableList.filter((t: any) => t.status === 'available').length;
  const todayRevenue = summary?.revenue || 0;
  const todayOrders = summary?.total_orders || 0;

  const stats = [
    { label: "Today's Revenue", value: `PKR ${todayRevenue.toLocaleString()}`, icon: DollarSign, color: 'bg-green-50 text-green-600', href: '/restaurant/reports' },
    { label: "Today's Orders", value: todayOrders, icon: ClipboardList, color: 'bg-blue-50 text-blue-600', href: '/restaurant/orders' },
    { label: 'Active Orders', value: active, icon: ChefHat, color: 'bg-yellow-50 text-yellow-600', href: '/restaurant/kitchen' },
    { label: 'Tables Occupied', value: `${occupied}/${tableList.length}`, icon: TableProperties, color: 'bg-purple-50 text-purple-600', href: '/restaurant/tables' },
    { label: 'Tables Available', value: available, icon: TableProperties, color: 'bg-emerald-50 text-emerald-600', href: '/restaurant/tables' },
    { label: "Avg Order", value: `PKR ${Math.round(summary?.avg_order_value || 0).toLocaleString()}`, icon: TrendingUp, color: 'bg-indigo-50 text-indigo-600', href: '/restaurant/reports' },
  ];

  const recentOrders = orderList.slice(0, 6);

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Restaurant" subtitle="Live floor status & today's performance" />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href} className="bg-white rounded-xl border p-4 hover:shadow-md transition-shadow">
            <div className={`inline-flex p-2 rounded-lg ${s.color} mb-3`}>
              <s.icon size={20} />
            </div>
            <div className="text-2xl font-bold text-gray-900">{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Table Status */}
        <div className="bg-white rounded-xl border p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-900">Table Status</h3>
            <Link href="/restaurant/tables" className="text-sm text-blue-600 hover:underline">Manage</Link>
          </div>
          {tableList.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No tables added yet</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {tableList.map((t: any) => (
                <div key={t.id} className={`rounded-lg p-3 text-center border-2 ${
                  t.status === 'occupied' ? 'border-red-300 bg-red-50' :
                  t.status === 'reserved' ? 'border-yellow-300 bg-yellow-50' :
                  t.status === 'cleaning' ? 'border-blue-300 bg-blue-50' :
                  'border-green-300 bg-green-50'
                }`}>
                  <div className="text-sm font-bold text-gray-800">{t.table_no}</div>
                  <div className="text-xs text-gray-500">{t.capacity}p</div>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-4 mt-4 text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-200 inline-block"/>Available</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 inline-block"/>Occupied</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-200 inline-block"/>Reserved</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-200 inline-block"/>Cleaning</span>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="bg-white rounded-xl border p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-900">Recent Orders</h3>
            <Link href="/restaurant/orders" className="text-sm text-blue-600 hover:underline">View all</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No orders yet today</p>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{o.order_no}</p>
                    <p className="text-xs text-gray-500">{o.order_type.replace('_', ' ')} · {o.items?.length || 0} items</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">PKR {o.total.toLocaleString()}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      o.status === 'paid' ? 'bg-green-100 text-green-700' :
                      o.status === 'preparing' ? 'bg-yellow-100 text-yellow-700' :
                      o.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                      'bg-blue-100 text-blue-700'
                    }`}>{o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl border p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'New Order', href: '/restaurant/orders', icon: ClipboardList, color: 'bg-blue-500' },
            { label: 'Kitchen Display', href: '/restaurant/kitchen', icon: ChefHat, color: 'bg-orange-500' },
            { label: 'Manage Menu', href: '/restaurant/menu', icon: UtensilsCrossed, color: 'bg-purple-500' },
            { label: 'View Reports', href: '/restaurant/reports', icon: TrendingUp, color: 'bg-green-500' },
          ].map(a => (
            <Link key={a.href} href={a.href} className="flex items-center gap-3 p-4 rounded-xl hover:opacity-90 transition-opacity text-[#101828]" style={{ backgroundColor: a.color.replace('bg-', '') }}>
              <a.icon size={20} />
              <span className="font-medium text-sm">{a.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
