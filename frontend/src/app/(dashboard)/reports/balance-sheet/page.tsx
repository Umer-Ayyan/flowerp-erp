'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { motion } from 'framer-motion';
import { Printer, RefreshCw, TrendingUp, TrendingDown, Scale, Wallet, Package, Users, Truck } from 'lucide-react';

const fmt = (n: number) => `PKR ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const pct = (a: number, b: number) => b > 0 ? `${((a / b) * 100).toFixed(1)}%` : '—';

export default function BalanceSheetPage() {
  const today = new Date().toISOString().split('T')[0];
  const [asOf, setAsOf] = useState(today);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['balance-sheet', asOf],
    queryFn: () => api.get(`/reporting/reports/balance-sheet?as_of=${asOf}`).then(r => r.data),
  });

  const bs = data;
  const isBalanced = bs ? Math.abs(bs.assets.total - bs.total_liabilities_and_equity) < 1 : false;

  return (
    <div className="space-y-6 print:space-y-4 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Balance Sheet</h1>
          <p className="text-sm text-gray-400 mt-0.5">Financial position of your business</p>
        </div>
        <div className="flex items-center gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">As of Date</label>
            <input type="date" value={asOf} onChange={e => setAsOf(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-violet-400" />
          </div>
          <button onClick={() => refetch()} className="mt-5 p-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-500">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button onClick={() => window.print()} className="mt-5 flex items-center gap-2 px-4 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 transition-colors">
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>

      {/* Print Title */}
      <div className="hidden print:block text-center mb-6">
        <h1 className="text-2xl font-bold">Balance Sheet</h1>
        <p className="text-gray-500">As of {new Date(asOf).toLocaleDateString('en-PK', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* P&L Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
            {[
              { label: 'Total Revenue', value: bs?.summary?.total_revenue || 0, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Cost of Goods', value: bs?.summary?.cogs || 0, icon: Package, color: 'text-orange-600', bg: 'bg-orange-50' },
              { label: 'Gross Profit', value: bs?.summary?.gross_profit || 0, icon: TrendingUp, color: (bs?.summary?.gross_profit || 0) >= 0 ? 'text-emerald-600' : 'text-red-600', bg: (bs?.summary?.gross_profit || 0) >= 0 ? 'bg-emerald-50' : 'bg-red-50' },
              { label: 'Net Profit', value: bs?.summary?.net_profit || 0, icon: Scale, color: (bs?.summary?.net_profit || 0) >= 0 ? 'text-violet-600' : 'text-red-600', bg: (bs?.summary?.net_profit || 0) >= 0 ? 'bg-violet-50' : 'bg-red-50' },
            ].map((c, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className={`${c.bg} rounded-2xl p-4 border border-white`}>
                <div className="flex items-center gap-2 mb-2">
                  <c.icon className={`h-4 w-4 ${c.color}`} />
                  <span className="text-xs font-semibold text-gray-500">{c.label}</span>
                </div>
                <p className={`text-lg font-bold ${c.color}`}>{fmt(c.value)}</p>
              </motion.div>
            ))}
          </div>

          {/* Main Balance Sheet — two columns */}
          <div className="grid md:grid-cols-2 gap-6">

            {/* ASSETS */}
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <div className="bg-blue-600 px-5 py-3 flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#101828]" />
                <h2 className="font-bold text-[#101828]">ASSETS</h2>
                <span className="ml-auto text-blue-200 text-sm font-semibold">{fmt(bs?.assets?.total || 0)}</span>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Current Assets</p>

                <div className="flex justify-between items-center py-2 border-b border-gray-50">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-blue-400" />
                    <span className="text-sm text-gray-700">Cash & Bank</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">{fmt(bs?.assets?.cash_and_bank || 0)}</span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-gray-50">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-violet-400" />
                    <div>
                      <span className="text-sm text-gray-700">Accounts Receivable</span>
                      <p className="text-xs text-gray-400">Customers owe you</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">{fmt(bs?.assets?.accounts_receivable || 0)}</span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-gray-50">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-orange-400" />
                    <div>
                      <span className="text-sm text-gray-700">Inventory / Stock</span>
                      <p className="text-xs text-gray-400">Stock on hand value</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">{fmt(bs?.assets?.inventory || 0)}</span>
                </div>

                <div className="flex justify-between items-center py-3 bg-blue-50 rounded-xl px-3 mt-2">
                  <span className="font-bold text-blue-700">Total Assets</span>
                  <span className="font-bold text-blue-700 text-lg">{fmt(bs?.assets?.total || 0)}</span>
                </div>
              </div>
            </motion.div>

            {/* LIABILITIES + EQUITY */}
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}
              className="space-y-4">

              {/* Liabilities */}
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                <div className="bg-red-500 px-5 py-3 flex items-center gap-2">
                  <Truck className="h-5 w-5 text-[#101828]" />
                  <h2 className="font-bold text-[#101828]">LIABILITIES</h2>
                  <span className="ml-auto text-red-100 text-sm font-semibold">{fmt(bs?.liabilities?.total || 0)}</span>
                </div>
                <div className="p-5 space-y-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Current Liabilities</p>

                  <div className="flex justify-between items-center py-2 border-b border-gray-50">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-red-400" />
                      <div>
                        <span className="text-sm text-gray-700">Accounts Payable</span>
                        <p className="text-xs text-gray-400">You owe vendors</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-red-600">{fmt(bs?.liabilities?.accounts_payable || 0)}</span>
                  </div>

                  <div className="flex justify-between items-center py-3 bg-red-50 rounded-xl px-3 mt-2">
                    <span className="font-bold text-red-700">Total Liabilities</span>
                    <span className="font-bold text-red-700 text-lg">{fmt(bs?.liabilities?.total || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Equity */}
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                <div className="bg-emerald-600 px-5 py-3 flex items-center gap-2">
                  <Scale className="h-5 w-5 text-[#101828]" />
                  <h2 className="font-bold text-[#101828]">EQUITY / NET WORTH</h2>
                  <span className="ml-auto text-emerald-100 text-sm font-semibold">{fmt(bs?.equity?.total || 0)}</span>
                </div>
                <div className="p-5 space-y-3">

                  <div className="flex justify-between items-center py-2 border-b border-gray-50">
                    <div>
                      <span className="text-sm text-gray-700">Retained Earnings</span>
                      <p className="text-xs text-gray-400">Revenue − COGS − Expenses</p>
                    </div>
                    <span className={`text-sm font-semibold ${(bs?.equity?.retained_earnings || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {fmt(bs?.equity?.retained_earnings || 0)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-3 bg-emerald-50 rounded-xl px-3 mt-2">
                    <span className="font-bold text-emerald-700">Total Equity</span>
                    <span className="font-bold text-emerald-700 text-lg">{fmt(bs?.equity?.total || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Net Worth Box */}
              <div className={`rounded-2xl p-4 border-2 ${(bs?.net_worth || 0) >= 0 ? 'bg-violet-50 border-violet-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-bold text-gray-800">Net Worth</p>
                    <p className="text-xs text-gray-500">Total Assets − Total Liabilities</p>
                  </div>
                  <p className={`text-2xl font-extrabold ${(bs?.net_worth || 0) >= 0 ? 'text-violet-700' : 'text-red-600'}`}>
                    {fmt(bs?.net_worth || 0)}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* P&L Detail */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-violet-600" />
              <h2 className="font-bold text-gray-800">Profit & Loss Summary</h2>
              <span className="text-xs text-gray-400 ml-2">(All time up to {new Date(asOf).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })})</span>
            </div>
            <div className="p-5">
              <div className="space-y-2 max-w-md">
                {[
                  { label: 'Total Revenue (Sales)', value: bs?.summary?.total_revenue || 0, color: 'text-blue-600' },
                  { label: 'Cost of Goods Sold', value: -(bs?.summary?.cogs || 0), color: 'text-orange-600', prefix: '−' },
                ].map((r, i) => (
                  <div key={i} className="flex justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-600">{r.label}</span>
                    <span className={`text-sm font-semibold ${r.color}`}>
                      {r.prefix}{fmt(Math.abs(r.value))}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between py-2 border-b border-gray-100 font-semibold">
                  <span className="text-sm text-gray-800">Gross Profit</span>
                  <span className={`text-sm font-bold ${(bs?.summary?.gross_profit || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {fmt(bs?.summary?.gross_profit || 0)}
                    <span className="text-xs font-normal ml-1 text-gray-400">
                      ({pct(bs?.summary?.gross_profit || 0, bs?.summary?.total_revenue || 0)} margin)
                    </span>
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-50">
                  <span className="text-sm text-gray-600">Operating Expenses</span>
                  <span className="text-sm font-semibold text-red-500">−{fmt(bs?.summary?.expenses || 0)}</span>
                </div>
                <div className="flex justify-between py-3 bg-white rounded-xl px-4 mt-2">
                  <span className="font-bold text-[#101828]">Net Profit</span>
                  <span className={`font-extrabold text-lg ${(bs?.summary?.net_profit || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {fmt(bs?.summary?.net_profit || 0)}
                    <span className="text-sm font-normal ml-1 opacity-60">
                      ({pct(bs?.summary?.net_profit || 0, bs?.summary?.total_revenue || 0)})
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Balanced indicator */}
          <div className={`text-center text-xs font-semibold py-2 rounded-xl print:hidden ${isBalanced ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
            {isBalanced ? '✅ Balance sheet is balanced (Assets = Liabilities + Equity)' : '⚠ Balance sheet may have pending transactions'}
          </div>
        </>
      )}
    </div>
  );
}
