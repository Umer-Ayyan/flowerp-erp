'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Download, ChevronDown, ChevronRight,
  TrendingUp, TrendingDown, Wallet, Package,
} from 'lucide-react';
import Link from 'next/link';

const fmt = (n: number) => `PKR ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;

export default function VendorLedgerPage() {
  const { id } = useParams<{ id: string }>();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);

  const params = new URLSearchParams();
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);

  const { data, isLoading } = useQuery({
    queryKey: ['vendor-ledger', id, dateFrom, dateTo],
    queryFn: () => api.get(`/purchasing/vendors/${id}/ledger?${params}`).then(r => r.data),
    enabled: !!id,
  });

  const toggleExpand = (ref: string) =>
    setExpanded(p => p.includes(ref) ? p.filter(x => x !== ref) : [...p, ref]);

  const printLedger = () => window.print();

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
    </div>
  );

  const vendor = data?.vendor;
  const entries: any[] = data?.entries || [];

  return (
    <div className="space-y-6 print:space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/purchasing/vendors"
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Vendor Ledger</h1>
            <p className="text-sm text-gray-400">{vendor?.name}</p>
          </div>
        </div>
        <button onClick={printLedger}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 transition-colors">
          <Download className="h-4 w-4" /> Print / Export
        </button>
      </div>

      {/* Print header */}
      <div className="hidden print:block text-center mb-4">
        <h1 className="text-2xl font-bold">Vendor Ledger Statement</h1>
        <p className="text-lg font-semibold mt-1">{vendor?.name}</p>
        {vendor?.phone && <p className="text-sm text-gray-500">Ph: {vendor.phone}</p>}
        {(dateFrom || dateTo) && (
          <p className="text-sm text-gray-500">Period: {dateFrom || '—'} to {dateTo || '—'}</p>
        )}
      </div>

      {/* Date Filter */}
      <div className="flex gap-3 items-end print:hidden">
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">From Date</label>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-violet-400" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">To Date</label>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-violet-400" />
        </div>
        {(dateFrom || dateTo) && (
          <button onClick={() => { setDateFrom(''); setDateTo(''); }}
            className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 border border-gray-200 rounded-xl transition-colors">
            Clear
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Opening Balance', value: data?.opening_balance || 0, icon: Wallet, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Total Purchases', value: data?.total_purchases || 0, icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Total Payments', value: data?.total_payments || 0, icon: TrendingDown, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Closing Balance', value: data?.closing_balance || 0, icon: Wallet, color: (data?.closing_balance || 0) > 0 ? 'text-red-600' : 'text-emerald-600', bg: (data?.closing_balance || 0) > 0 ? 'bg-red-50' : 'bg-emerald-50' },
        ].map((c, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={`${c.bg} rounded-2xl p-4 border border-gray-100`}>
            <div className="flex items-center gap-2 mb-2">
              <c.icon className={`h-4 w-4 ${c.color}`} />
              <span className="text-xs font-semibold text-gray-500">{c.label}</span>
            </div>
            <p className={`text-lg font-bold ${c.color}`}>{fmt(c.value)}</p>
          </motion.div>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        {/* Table Header */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wide">
          <div className="col-span-1">Date</div>
          <div className="col-span-1">Ref#</div>
          <div className="col-span-5">Description</div>
          <div className="col-span-2 text-right">Debit (Purchase)</div>
          <div className="col-span-2 text-right">Credit (Payment)</div>
          <div className="col-span-1 text-right">Balance</div>
        </div>

        {/* Opening Balance Row */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 border-b border-gray-100 bg-blue-50/40">
          <div className="col-span-1 text-xs text-gray-400">—</div>
          <div className="col-span-1 text-xs text-gray-400">—</div>
          <div className="col-span-5 text-sm font-semibold text-blue-700">Opening Balance</div>
          <div className="col-span-2 text-right text-sm text-gray-400">—</div>
          <div className="col-span-2 text-right text-sm text-gray-400">—</div>
          <div className="col-span-1 text-right text-sm font-bold text-blue-700">{fmt(data?.opening_balance || 0)}</div>
        </div>

        {/* Entries */}
        {entries.length === 0 ? (
          <div className="text-center py-16">
            <Package className="h-10 w-10 text-gray-700 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No transactions found</p>
          </div>
        ) : (
          entries.map((entry, i) => (
            <div key={i}>
              {/* Main row */}
              <div
                className={`grid grid-cols-12 gap-2 px-5 py-3 border-b border-gray-50 hover:bg-gray-50/60 transition-colors ${
                  entry.type === 'payment' ? 'bg-emerald-50/30' : ''
                }`}
              >
                <div className="col-span-1 text-xs text-gray-500">
                  {entry.date ? new Date(entry.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }) : '—'}
                </div>
                <div className="col-span-1 text-xs font-mono text-violet-600">{entry.ref}</div>
                <div className="col-span-5 flex items-center gap-2">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    entry.type === 'payment' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'
                  }`}>
                    {entry.type === 'payment' ? 'Payment' : 'Purchase'}
                  </span>
                  <span className="text-sm text-gray-700">{entry.description}</span>
                  {entry.type === 'purchase' && entry.items?.length > 0 && (
                    <button onClick={() => toggleExpand(`${i}-${entry.ref}`)}
                      className="ml-auto text-gray-400 hover:text-violet-600 transition-colors">
                      {expanded.includes(`${i}-${entry.ref}`)
                        ? <ChevronDown className="h-4 w-4" />
                        : <ChevronRight className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                <div className="col-span-2 text-right text-sm font-semibold text-orange-600">
                  {entry.debit > 0 ? fmt(entry.debit) : '—'}
                </div>
                <div className="col-span-2 text-right text-sm font-semibold text-emerald-600">
                  {entry.credit > 0 ? fmt(entry.credit) : '—'}
                </div>
                <div className={`col-span-1 text-right text-sm font-bold ${entry.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {fmt(entry.balance)}
                </div>
              </div>

              {/* Items expandable */}
              {entry.type === 'purchase' && expanded.includes(`${i}-${entry.ref}`) && entry.items?.length > 0 && (
                <div className="px-5 py-3 bg-gray-50/80 border-b border-gray-100">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items Detail</p>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-gray-400 font-semibold">
                        <th className="text-left pb-1">Product</th>
                        <th className="text-right pb-1">Qty</th>
                        <th className="text-right pb-1">Unit Price</th>
                        <th className="text-right pb-1">Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entry.items.map((item: any, j: number) => (
                        <tr key={j} className="border-t border-gray-100">
                          <td className="py-1 text-gray-700">{item.product_name}</td>
                          <td className="py-1 text-right text-gray-600">{item.qty}</td>
                          <td className="py-1 text-right text-gray-600">{fmt(item.unit_price)}</td>
                          <td className="py-1 text-right font-semibold text-gray-800">{fmt(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}

        {/* Closing Balance */}
        {entries.length > 0 && (
          <div className="grid grid-cols-12 gap-2 px-5 py-4 bg-white">
            <div className="col-span-1" />
            <div className="col-span-1" />
            <div className="col-span-5 text-sm font-bold text-[#101828]">Closing Balance</div>
            <div className="col-span-2 text-right text-sm font-bold text-orange-300">{fmt(data?.total_purchases || 0)}</div>
            <div className="col-span-2 text-right text-sm font-bold text-emerald-300">{fmt(data?.total_payments || 0)}</div>
            <div className={`col-span-1 text-right text-base font-extrabold ${(data?.closing_balance || 0) > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
              {fmt(data?.closing_balance || 0)}
            </div>
          </div>
        )}
      </div>

      {/* Balance note */}
      {(data?.closing_balance || 0) > 0 && (
        <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-sm text-red-700 font-medium">
          ⚠ Outstanding payable to <strong>{vendor?.name}</strong>: <strong>{fmt(data?.closing_balance)}</strong>
        </div>
      )}
      {(data?.closing_balance || 0) <= 0 && entries.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 text-sm text-emerald-700 font-medium">
          ✅ All dues cleared with <strong>{vendor?.name}</strong>
        </div>
      )}
    </div>
  );
}
