'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import {
  Package, ShoppingCart, DollarSign, Users,
  AlertTriangle, Truck, ArrowRight
} from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';

function StatCard({ title, value, icon: Icon, color, sub, href }: any) {
  const card = (
    <div className="bg-white rounded-xl border border-slate-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {href && <ArrowRight className="w-4 h-4 text-slate-300" />}
      </div>
      <p className="text-2xl font-bold text-slate-900 mb-1">{value}</p>
      <p className="text-sm text-slate-500">{title}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}

export default function DashboardPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/reporting/dashboard')).data,
    refetchInterval: 60000,
  });

  const { data: recentOrders } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: async () => (await api.get('/sales/orders?page=1&page_size=5')).data,
  });

  const { data: lowStock } = useQuery({
    queryKey: ['low-stock'],
    queryFn: async () => (await api.get('/inventory/stock/levels?page=1&page_size=5&low_stock=true')).data,
  });

  const statsCards = [
    { title: 'Total Products', value: stats?.total_products ?? '—', icon: Package, color: 'bg-blue-800', href: '/inventory/products' },
    { title: 'Orders Today', value: stats?.orders_today ?? '—', icon: ShoppingCart, color: 'bg-violet-600', href: '/sales/orders' },
    { title: "Today's Revenue", value: stats?.revenue_today != null ? formatCurrency(stats.revenue_today) : '—', icon: DollarSign, color: 'bg-green-600', sub: `This month: ${stats?.revenue_this_month != null ? formatCurrency(stats.revenue_this_month) : '—'}` },
    { title: 'Total Customers', value: stats?.total_customers ?? '—', icon: Users, color: 'bg-cyan-600', href: '/sales/customers' },
    { title: 'Low Stock Items', value: stats?.low_stock_items ?? '—', icon: AlertTriangle, color: 'bg-red-600', href: '/inventory/stock' },
    { title: 'Pending Deliveries', value: stats?.pending_deliveries ?? '—', icon: Truck, color: 'bg-orange-500', href: '/distribution/deliveries' },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Welcome back — here's what's happening today</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 bg-slate-100 rounded-xl animate-pulse" />
            ))
          : statsCards.map((card) => <StatCard key={card.title} {...card} />)
        }
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Recent Orders</h2>
            <Link href="/sales/orders" className="text-sm text-blue-800 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(!recentOrders?.items || recentOrders.items.length === 0) && (
              <p className="text-center text-slate-400 py-8 text-sm">No orders yet</p>
            )}
            {recentOrders?.items?.map((order: any) => (
              <Link key={order.id} href={`/sales/orders/${order.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50">
                <div>
                  <p className="text-sm font-semibold text-blue-800">{order.number}</p>
                  <p className="text-xs text-slate-400">{order.customer?.name}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={order.status} />
                  <p className="text-xs text-slate-400 mt-1">{formatCurrency(order.total_amount)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Low Stock Alerts</h2>
            <Link href="/inventory/stock" className="text-sm text-blue-800 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(!lowStock?.items || lowStock.items.length === 0) && (
              <p className="text-center text-slate-400 py-8 text-sm">All stock levels are healthy</p>
            )}
            {lowStock?.items?.map((item: any) => (
              <div key={item.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-800">{item.product?.name}</p>
                  <p className="text-xs text-slate-400 font-mono">{item.product?.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-600">{item.quantity_on_hand}</p>
                  <p className="text-xs text-slate-400">Reorder at {item.product?.reorder_point}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
