'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DollarSign, ShoppingBag, TrendingUp, UtensilsCrossed } from 'lucide-react';

export default function RestaurantReportsPage() {
  const [days, setDays] = useState(30);

  const { data: summary, isLoading } = useQuery({
    queryKey: ['restaurant-summary', days],
    queryFn: () => api.get(`/restaurant/reports/summary?days=${days}`).then(r => r.data),
  });

  if (isLoading) return <div className="p-6 text-center text-gray-400">Loading...</div>;

  const topItems = summary?.top_items || [];
  const daily = summary?.daily_trend || [];
  const byType = summary?.by_type || {};
  const maxRevenue = Math.max(...daily.map((d: any) => d.revenue), 1);

  const typeColors: Record<string, string> = { dine_in: 'bg-blue-500', takeaway: 'bg-green-500', delivery: 'bg-purple-500' };
  const typeLabels: Record<string, string> = { dine_in: 'Dine In', takeaway: 'Takeaway', delivery: 'Delivery' };

  const totalByType = Object.values(byType).reduce((s: any, v: any) => s + v.revenue, 0) as number;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Restaurant Reports" subtitle="Sales, revenue & popular items" />
        <select className="px-3 py-2 border rounded-lg text-sm" value={days} onChange={e => setDays(Number(e.target.value))}>
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: `PKR ${(summary?.revenue || 0).toLocaleString()}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Orders', value: summary?.total_orders || 0, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Avg Order Value', value: `PKR ${(summary?.avg_order_value || 0).toLocaleString()}`, icon: TrendingUp, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Menu Items Sold', value: topItems.reduce((s: any, i: any) => s + i.qty_sold, 0), icon: UtensilsCrossed, color: 'text-orange-600', bg: 'bg-orange-50' },
        ].map(c => (
          <div key={c.label} className="bg-white rounded-xl border p-4">
            <div className={`inline-flex p-2 rounded-lg ${c.bg} ${c.color} mb-3`}><c.icon size={20} /></div>
            <div className={`text-2xl font-bold ${c.color}`}>{c.value}</div>
            <div className="text-xs text-gray-500 mt-1">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue by Order Type */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Revenue by Order Type</h3>
          {Object.keys(byType).length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No data yet</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(byType).map(([type, data]: [string, any]) => (
                <div key={type} className="flex items-center gap-3">
                  <div className="w-20 text-xs text-gray-500">{typeLabels[type] || type}</div>
                  <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                    <div className={`h-full rounded-full ${typeColors[type] || 'bg-gray-400'}`} style={{ width: `${totalByType ? (data.revenue / totalByType) * 100 : 0}%` }} />
                  </div>
                  <div className="text-sm font-medium text-gray-700 w-28 text-right">PKR {data.revenue.toLocaleString()}</div>
                  <div className="text-xs text-gray-400 w-12 text-right">{data.count} orders</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Selling Items */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Top Selling Items</h3>
          {topItems.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No sales data yet</p>
          ) : (
            <div className="space-y-2">
              {topItems.slice(0, 8).map((item: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b last:border-0">
                  <span className="text-sm font-bold text-gray-400 w-5">#{i + 1}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{item.item_name}</p>
                    <p className="text-xs text-gray-400">{item.qty_sold} sold</p>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">PKR {item.revenue.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Daily Revenue Trend */}
      {daily.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Daily Revenue Trend</h3>
          <div className="flex items-end gap-1 h-40 overflow-x-auto pb-1">
            {daily.map((d: any) => (
              <div key={d.day} className="flex-1 min-w-[28px] flex flex-col items-center gap-1">
                <div className="text-xs text-gray-400" style={{ fontSize: '10px' }}>{d.revenue > 0 ? `${(d.revenue/1000).toFixed(0)}k` : ''}</div>
                <div className="w-full bg-blue-500 rounded-t-sm hover:bg-blue-600 transition-colors cursor-default"
                  style={{ height: `${Math.max((d.revenue / maxRevenue) * 100, 2)}px` }}
                  title={`${d.day}: PKR ${d.revenue.toLocaleString()} (${d.orders} orders)`} />
                <div className="text-gray-400" style={{ fontSize: '9px' }}>{d.day?.slice(5)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
