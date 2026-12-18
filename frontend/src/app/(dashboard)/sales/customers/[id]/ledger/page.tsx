'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  ArrowLeft, Download, TrendingUp, TrendingDown, Wallet, Package,
} from 'lucide-react';
import Link from 'next/link';

const fmt = (n: number) => `PKR ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;

export default function CustomerLedgerPage() {
  const { id } = useParams<{ id: string }>();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const params = new URLSearchParams();
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);

  const { data, isLoading } = useQuery({
    queryKey: ['customer-ledger', id, dateFrom, dateTo],
    queryFn: () => api.get(`/finance/payments/ledger/customer/${id}?${params}`).then(r => r.data),
    enabled: !!id,
  });

  const printLedger = () => window.print();

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
    </div>
  );

  const invoices: any[] = data?.invoices || [];
  const payments: any[] = data?.payments || [];

  // Build chronological entries
  const entries: any[] = [
    ...invoices.map((inv: any) => ({
      date: inv.invoice_date,
      ref: inv.number,
      type: 'invoice',
      description: `Invoice #${inv.number}`,
      debit: parseFloat(inv.total_amount || 0),
      credit: 0,
    })),
    ...payments.map((pay: any) => ({
      date: pay.payment_date,
      ref: pay.reference || pay.id?.slice(0, 8),
      type: 'payment',
      description: pay.notes || 'Payment received',
      debit: 0,
      credit: parseFloat(pay.amount || 0),
    })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Running balance
  let runningBalance = 0;
  const entriesWithBalance = entries.map(e => {
    runningBalance += e.debit - e.credit;
    return { ...e, balance: runningBalance };
  });

  return (
    <div className="space-y-6 print:space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/sales/customers"
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Customer Ledger</h1>
            <p className="text-sm text-gray-400">Customer statement of account</p>
          </div>
        </div>
        <button onClick={printLedger}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 transition-colors">
          <Download className="h-4 w-4" /> Print / Export
        </button>
      </div>

      {/* Print header */}
      <div className="hidden print:block text-center mb-4">
        <h1 className="text-2xl font-bold">Customer Ledger Statement</h1>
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
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: 'Total Invoiced', value: data?.total_invoiced || 0, icon: TrendingUp, color: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Total Paid', value: data?.total_paid || 0, icon: TrendingDown, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Balance Due', value: data?.balance || 0, icon: Wallet, color: (data?.balance || 0) > 0 ? 'text-red-600' : 'text-emerald-600', bg: (data?.balance || 0) > 0 ? 'bg-red-50' : 'bg-emerald-50' },
        ].map((c, i) => (
          <div key={i} className={`${c.bg} rounded-2xl p-4 border border-gray-100`}>
            <div className="flex items-center gap-2 mb-2">
              <c.icon className={`h-4 w-4 ${c.color}`} />
              <span className="text-xs font-semibold text-gray-500">{c.label}</span>
            </div>
            <p className={`text-lg font-bold ${c.color}`}>{fmt(c.value)}</p>
          </div>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <div className="grid grid-cols-12 gap-2 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wide">
          <div className="col-span-1">Date</div>
          <div className="col-span-2">Ref#</div>
          <div className="col-span-5">Description</div>
          <div className="col-span-1 text-right">Debit</div>
          <div className="col-span-1 text-right">Credit</div>
          <div className="col-span-2 text-right">Balance</div>
        </div>

        {entriesWithBalance.length === 0 ? (
          <div className="text-center py-16">
            <Package className="h-10 w-10 text-gray-700 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No transactions found</p>
          </div>
        ) : (
          entriesWithBalance.map((entry, i) => (
            <div
              key={i}
              className={`grid grid-cols-12 gap-2 px-5 py-3 border-b border-gray-50 hover:bg-gray-50/60 transition-colors ${
                entry.type === 'payment' ? 'bg-emerald-50/30' : ''
              }`}
            >
              <div className="col-span-1 text-xs text-gray-500">
                {entry.date ? new Date(entry.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }) : '—'}
              </div>
              <div className="col-span-2 text-xs font-mono text-violet-600 truncate">{entry.ref}</div>
              <div className="col-span-5 flex items-center gap-2">
                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  entry.type === 'payment' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'
                }`}>
                  {entry.type === 'payment' ? 'Payment' : 'Invoice'}
                </span>
                <span className="text-sm text-gray-700 truncate">{entry.description}</span>
              </div>
              <div className="col-span-1 text-right text-sm font-semibold text-orange-600">
                {entry.debit > 0 ? fmt(entry.debit) : '—'}
              </div>
              <div className="col-span-1 text-right text-sm font-semibold text-emerald-600">
                {entry.credit > 0 ? fmt(entry.credit) : '—'}
              </div>
              <div className={`col-span-2 text-right text-sm font-bold ${entry.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {fmt(entry.balance)}
              </div>
            </div>
          ))
        )}

        {entriesWithBalance.length > 0 && (
          <div className="grid grid-cols-12 gap-2 px-5 py-4 bg-white">
            <div className="col-span-1" />
            <div className="col-span-2" />
            <div className="col-span-5 text-sm font-bold text-[#101828]">Closing Balance</div>
            <div className="col-span-1 text-right text-sm font-bold text-orange-300">{fmt(data?.total_invoiced || 0)}</div>
            <div className="col-span-1 text-right text-sm font-bold text-emerald-300">{fmt(data?.total_paid || 0)}</div>
            <div className={`col-span-2 text-right text-base font-extrabold ${(data?.balance || 0) > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
              {fmt(data?.balance || 0)}
            </div>
          </div>
        )}
      </div>

      {/* Balance note */}
      {(data?.balance || 0) > 0 && (
        <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-sm text-red-700 font-medium">
          Outstanding receivable: <strong>{fmt(data?.balance)}</strong>
        </div>
      )}
      {(data?.balance || 0) <= 0 && entriesWithBalance.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 text-sm text-emerald-700 font-medium">
          All dues cleared by this customer.
        </div>
      )}
    </div>
  );
}
