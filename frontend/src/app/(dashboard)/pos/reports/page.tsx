'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Download } from 'lucide-react';

interface DailyReport {
  revenue: number;
  transactions: number;
  avg_sale: number;
  top_product?: string;
  hourly: { hour: number; sales: number }[];
  payment_methods: { method: string; amount: number; count: number }[];
  top_products: { rank: number; product_name: string; qty_sold: number; revenue: number }[];
  expenses: { category: string; amount: number }[];
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Cash 💵', card: 'Card 💳', easypaisa: 'Easypaisa 📱', jazzcash: 'JazzCash 📱', bank: 'Bank 🏦',
};

function quickDate(type: 'today' | 'week' | 'month') {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  if (type === 'today') return { from: fmt(today), to: fmt(today) };
  if (type === 'week') {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    return { from: fmt(start), to: fmt(today) };
  }
  return { from: fmt(new Date(today.getFullYear(), today.getMonth(), 1)), to: fmt(today) };
}

export default function POSReportsPage() {
  const today = new Date().toISOString().split('T')[0];
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);

  const { data: report, isLoading } = useQuery<DailyReport>({
    queryKey: ['pos-daily-report', dateFrom, dateTo],
    queryFn: () => api.get(`/pos/reports/daily?from=${dateFrom}&to=${dateTo}`).then(r => r.data),
  });

  const setQuick = (type: 'today' | 'week' | 'month') => {
    const { from, to } = quickDate(type);
    setDateFrom(from); setDateTo(to);
  };

  // Hourly chart (8am–8pm = hours 8–20)
  const hours = Array.from({ length: 13 }, (_, i) => i + 8);
  const hourlyMap: Record<number, number> = {};
  (report?.hourly || []).forEach(h => { hourlyMap[h.hour] = h.sales; });
  const maxHourlySales = Math.max(...hours.map(h => hourlyMap[h] || 0), 1);

  // Payment breakdown
  const totalPayments = (report?.payment_methods || []).reduce((s, p) => s + p.amount, 0) || 1;

  // CSV export
  const exportCSV = () => {
    const rows = [
      ['Rank', 'Product', 'Qty Sold', 'Revenue', '% of Total'],
      ...(report?.top_products || []).map(p => [
        p.rank, p.product_name, p.qty_sold, p.revenue,
        `${((p.revenue / (report?.revenue || 1)) * 100).toFixed(1)}%`,
      ]),
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `pos-report-${dateFrom}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="POS Reports"
        subtitle="Sales performance and analytics"
        actions={<Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={exportCSV}>Export CSV</Button>}
      />

      {/* Date range */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500">From</label>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500">To</label>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
        </div>
        <div className="flex gap-2 ml-auto">
          {(['today', 'week', 'month'] as const).map(q => (
            <button key={q} onClick={() => setQuick(q)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600 capitalize transition-colors">
              {q === 'week' ? 'This Week' : q === 'month' ? 'This Month' : 'Today'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Revenue', value: `PKR ${(report?.revenue || 0).toLocaleString()}`, color: 'text-green-600' },
          { label: 'Transactions', value: (report?.transactions || 0).toString(), color: 'text-blue-600' },
          { label: 'Avg Sale', value: `PKR ${Math.round(report?.avg_sale || 0).toLocaleString()}`, color: 'text-violet-600' },
          { label: 'Top Product', value: report?.top_product || '—', color: 'text-orange-600' },
        ].map(card => (
          <div key={card.label} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-gray-500 mb-1">{card.label}</div>
            <div className={`text-lg font-bold truncate ${card.color}`}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Hourly Sales Chart */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Hourly Sales (8am – 8pm)</h3>
          <div className="flex items-end gap-1.5 h-40">
            {hours.map(h => {
              const sales = hourlyMap[h] || 0;
              const heightPct = Math.max(2, (sales / maxHourlySales) * 100);
              const label = h > 12 ? `${h - 12}pm` : h === 12 ? '12pm' : `${h}am`;
              return (
                <div key={h} className="flex-1 flex flex-col items-center gap-1 group relative">
                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-1 bg-gray-900 text-white text-xs rounded px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                    {label}: PKR {sales.toLocaleString()}
                  </div>
                  <div
                    className="w-full bg-violet-500 rounded-t-sm hover:bg-violet-600 transition-colors cursor-pointer"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[9px] text-gray-400 rotate-45 origin-left">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Payment Methods</h3>
          <div className="space-y-3">
            {(report?.payment_methods || []).map(pm => {
              const pct = ((pm.amount / totalPayments) * 100).toFixed(1);
              return (
                <div key={pm.method}>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>{PAYMENT_LABELS[pm.method] || pm.method}</span>
                    <span className="font-medium">PKR {pm.amount.toLocaleString()} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {(!report?.payment_methods || report.payment_methods.length === 0) && (
              <div className="text-sm text-gray-400 text-center py-6">No payment data for this period</div>
            )}
          </div>
        </div>
      </div>

      {/* Top Products Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h3 className="text-sm font-semibold text-gray-700">Top 10 Products</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 text-left">Rank</th>
              <th className="px-4 py-3 text-left">Product</th>
              <th className="px-4 py-3 text-right">Qty Sold</th>
              <th className="px-4 py-3 text-right">Revenue</th>
              <th className="px-4 py-3 text-right">% of Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <tr><td colSpan={5} className="py-8 text-center text-gray-400">Loading...</td></tr>
            ) : (report?.top_products || []).length === 0 ? (
              <tr><td colSpan={5} className="py-8 text-center text-gray-400">No data for this period</td></tr>
            ) : (report?.top_products || []).map(p => (
              <tr key={p.rank} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <span className={`w-6 h-6 inline-flex items-center justify-center rounded-full text-xs font-bold ${p.rank <= 3 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>
                    {p.rank}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">{p.product_name}</td>
                <td className="px-4 py-3 text-right text-gray-600">{p.qty_sold}</td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">PKR {p.revenue.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-violet-600">
                  {((p.revenue / (report?.revenue || 1)) * 100).toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Expenses Summary */}
      {(report?.expenses || []).length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Expenses Summary</h3>
          <div className="space-y-2">
            {report!.expenses.map((e, i) => (
              <div key={i} className="flex justify-between text-sm text-gray-600">
                <span className="capitalize">{e.category}</span>
                <span className="font-medium text-red-600">PKR {e.amount.toLocaleString()}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm font-semibold text-gray-900 pt-2 border-t border-gray-100">
              <span>Total Expenses</span>
              <span className="text-red-600">PKR {report!.expenses.reduce((s, e) => s + e.amount, 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
