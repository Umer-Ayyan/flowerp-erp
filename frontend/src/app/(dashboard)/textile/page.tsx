'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import Link from 'next/link';
import { ClipboardList, Package, Settings, Archive, BarChart3 } from 'lucide-react';

interface DashboardData {
  active_orders: number;
  fabric_produced_this_month: number;
  yarn_stock_kg: number;
  machines_running: number;
  recent_orders: any[];
  status_breakdown: Record<string, number>;
}

export default function TextileDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/textile/dashboard')
      .then(r => setData(r.data))
      .finally(() => setLoading(false));
  }, []);

  const kpis = [
    {
      label: 'Active Orders',
      value: data?.active_orders ?? '—',
      icon: ClipboardList,
      color: 'text-violet-400',
      bg: 'bg-violet-900/30',
      href: '/textile/orders',
    },
    {
      label: 'Fabric Produced (m)',
      value: data ? `${data.fabric_produced_this_month.toLocaleString()} m` : '—',
      icon: BarChart3,
      color: 'text-blue-400',
      bg: 'bg-blue-900/30',
      href: '/textile/orders',
    },
    {
      label: 'Yarn Stock (kg)',
      value: data ? `${data.yarn_stock_kg.toLocaleString()} kg` : '—',
      icon: Package,
      color: 'text-green-400',
      bg: 'bg-green-900/30',
      href: '/textile/yarn',
    },
    {
      label: 'Machines Running',
      value: data?.machines_running ?? '—',
      icon: Settings,
      color: 'text-yellow-400',
      bg: 'bg-yellow-900/30',
      href: '/textile/machines',
    },
  ];

  const statusColors: Record<string, string> = {
    planned: 'bg-gray-500/20 text-gray-700',
    in_progress: 'bg-blue-500/20 text-blue-300',
    completed: 'bg-green-500/20 text-green-300',
    cancelled: 'bg-red-500/20 text-red-300',
  };

  const breakdown = data?.status_breakdown ?? {};
  const totalOrders = Object.values(breakdown).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Textile Management" />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(k => (
          <Link key={k.label} href={k.href}>
            <div className={`${k.bg} border border-gray-200 rounded-xl p-5 hover:border-gray-200 transition-colors cursor-pointer`}>
              <div className="flex items-center gap-2 mb-3">
                <k.icon className={k.color} size={20} />
              </div>
              <div className="text-2xl font-bold text-[#101828]">{loading ? '—' : k.value}</div>
              <div className="text-xs text-gray-400 mt-1">{k.label}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Chart */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h3 className="font-semibold text-[#101828] mb-4">Production Status</h3>
          <div className="space-y-3">
            {Object.entries(breakdown).map(([status, count]) => (
              <div key={status}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700 capitalize">{status.replace('_', ' ')}</span>
                  <span className="text-[#101828] font-medium">{count}</span>
                </div>
                <div className="w-full bg-white rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${
                      status === 'in_progress' ? 'bg-blue-500' :
                      status === 'completed' ? 'bg-green-500' :
                      status === 'planned' ? 'bg-gray-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${(count / totalOrders) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {Object.keys(breakdown).length === 0 && (
              <p className="text-gray-500 text-sm">No production orders yet</p>
            )}
          </div>
        </div>

        {/* Quick Links */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h3 className="font-semibold text-[#101828] mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {[
              { label: 'New Fabric Order', href: '/textile/orders', icon: ClipboardList },
              { label: 'Add Yarn Lot', href: '/textile/yarn', icon: Package },
              { label: 'Dyeing Records', href: '/textile/dyeing', icon: Archive },
              { label: 'Finishing Process', href: '/textile/finishing', icon: Archive },
              { label: 'Machine Status', href: '/textile/machines', icon: Settings },
              { label: 'Fabric Stock', href: '/textile/fabric-stock', icon: Archive },
            ].map(a => (
              <Link key={a.href} href={a.href}>
                <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <a.icon size={16} className="text-violet-400" />
                  <span className="text-sm text-gray-700">{a.label}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-gray-200">
            <h3 className="font-semibold text-[#101828]">Recent Orders</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {(data?.recent_orders ?? []).slice(0, 6).map((order: any) => (
              <div key={order.id} className="p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium text-[#101828]">{order.order_number}</p>
                  <p className="text-xs text-gray-400">{order.fabric_type}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${statusColors[order.status] ?? 'bg-gray-100 text-gray-300'}`}>
                  {order.status.replace('_', ' ')}
                </span>
              </div>
            ))}
            {(data?.recent_orders ?? []).length === 0 && (
              <p className="p-4 text-sm text-gray-500">No orders yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
