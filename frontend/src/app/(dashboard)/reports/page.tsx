'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatCurrency } from '@/lib/utils';
import { FileDown, TrendingUp, TrendingDown, DollarSign, AlertCircle } from 'lucide-react';

function StatCard({ label, value, sub, icon: Icon, color }: any) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-4 h-4 text-[#101828]" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function ReportsPage() {
  const today = new Date().toISOString().split('T')[0];
  const monthStart = today.slice(0, 7) + '-01';
  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(today);

  const { data: pl, isLoading: plLoading, refetch: refetchPL } = useQuery({
    queryKey: ['pl', fromDate, toDate],
    queryFn: async () => (await api.get(`/reporting/reports/profit-loss?from_date=${fromDate}&to_date=${toDate}`)).data,
  });

  const { data: arAging, isLoading: agingLoading } = useQuery({
    queryKey: ['ar-aging'],
    queryFn: async () => (await api.get('/reporting/reports/ar-aging')).data,
  });

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Financial and operational reports"
        actions={
          <a
            href="/api/v1/reporting/reports/stock-valuation/pdf"
            target="_blank"
            className="flex items-center gap-2 border border-slate-200 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
          >
            <FileDown className="w-4 h-4" /> Stock Valuation PDF
          </a>
        }
      />

      {/* P&L Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Profit & Loss Statement</h2>
          <div className="flex items-center gap-3">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none" />
            <span className="text-slate-400 text-sm">to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none" />
          </div>
        </div>

        {plLoading ? (
          <div className="grid grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : pl ? (
          <>
            <div className="grid grid-cols-4 gap-4 mb-6">
              <StatCard label="Revenue" value={formatCurrency(pl.revenue)} icon={TrendingUp} color="bg-blue-800" />
              <StatCard label="Cost of Goods Sold" value={formatCurrency(pl.cost_of_goods_sold)} icon={TrendingDown} color="bg-orange-500" />
              <StatCard
                label="Gross Profit"
                value={formatCurrency(pl.gross_profit)}
                sub={`Margin: ${pl.gross_margin_percent}%`}
                icon={DollarSign}
                color={pl.gross_profit >= 0 ? 'bg-green-600' : 'bg-red-600'}
              />
              <StatCard
                label="Net Profit"
                value={formatCurrency(pl.net_profit)}
                sub={`Margin: ${pl.net_margin_percent}%`}
                icon={DollarSign}
                color={pl.net_profit >= 0 ? 'bg-green-700' : 'bg-red-700'}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 border-t pt-4">
              <div className="text-sm space-y-2">
                <div className="flex justify-between"><span className="text-slate-500">Revenue</span><span className="font-medium">{formatCurrency(pl.revenue)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">- COGS</span><span className="font-medium text-red-600">({formatCurrency(pl.cost_of_goods_sold)})</span></div>
                <div className="flex justify-between font-semibold border-t pt-1"><span>Gross Profit</span><span className={pl.gross_profit >= 0 ? 'text-green-700' : 'text-red-700'}>{formatCurrency(pl.gross_profit)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">- Operating Expenses</span><span className="font-medium text-red-600">({formatCurrency(pl.operating_expenses)})</span></div>
                <div className="flex justify-between font-bold text-base border-t pt-1"><span>Net Profit</span><span className={pl.net_profit >= 0 ? 'text-green-700' : 'text-red-700'}>{formatCurrency(pl.net_profit)}</span></div>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* AR Aging */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Accounts Receivable Aging</h2>
        {agingLoading ? (
          <div className="h-32 bg-slate-100 rounded-xl animate-pulse" />
        ) : arAging ? (
          <div className="grid grid-cols-5 gap-4">
            {[
              { key: 'current', label: 'Current', color: 'bg-green-50 border-green-200 text-green-800' },
              { key: '1_30', label: '1–30 Days', color: 'bg-yellow-50 border-yellow-200 text-yellow-800' },
              { key: '31_60', label: '31–60 Days', color: 'bg-orange-50 border-orange-200 text-orange-800' },
              { key: '61_90', label: '61–90 Days', color: 'bg-red-50 border-red-200 text-red-800' },
              { key: 'over_90', label: '90+ Days', color: 'bg-red-100 border-red-300 text-red-900' },
            ].map(({ key, label, color }) => {
              const bucket = arAging.buckets[key];
              return (
                <div key={key} className={`rounded-xl border p-4 ${color}`}>
                  <p className="text-xs font-semibold uppercase mb-2">{label}</p>
                  <p className="text-xl font-bold">{formatCurrency(bucket?.amount || 0)}</p>
                  <p className="text-xs mt-1">{bucket?.count || 0} invoices</p>
                </div>
              );
            })}
          </div>
        ) : null}
        {arAging && (
          <div className="mt-4 pt-4 border-t flex justify-between text-sm">
            <span className="text-slate-500 font-medium">Total AR Outstanding</span>
            <span className="font-bold text-lg text-red-700">{formatCurrency(arAging.total)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
