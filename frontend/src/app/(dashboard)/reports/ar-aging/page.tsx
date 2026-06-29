'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Loader2, FileText } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';

const BUCKETS = [
  { key: 'current',  label: 'Current',       color: 'bg-emerald-100 text-emerald-700' },
  { key: '1_30',     label: '1–30 Days',     color: 'bg-yellow-100 text-yellow-700' },
  { key: '31_60',    label: '31–60 Days',    color: 'bg-orange-100 text-orange-700' },
  { key: '61_90',    label: '61–90 Days',    color: 'bg-red-100 text-red-700' },
  { key: 'over_90',  label: 'Over 90 Days',  color: 'bg-rose-100 text-rose-800' },
];

export default function ARAgingPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['ar-aging'],
    queryFn: () => api.get('/reporting/reports/ar-aging').then(r => r.data),
  });

  const totalCount = BUCKETS.reduce((s, { key }) => s + (data?.buckets?.[key]?.count ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="AR Aging Report"
        subtitle="Outstanding invoices grouped by age"
        actions={
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            {data?.generated_at && (
              <span>Generated: {new Date(data.generated_at).toLocaleString()}</span>
            )}
          </div>
        }
      />

      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
        </div>
      )}

      {isError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-600 text-sm">
          Failed to load AR aging report. Please try again.
        </div>
      )}

      {data && (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {BUCKETS.map(({ key, label, color }) => {
              const bucket = data.buckets?.[key] ?? { count: 0, amount: 0 };
              return (
                <div key={key} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>{label}</span>
                  <p className="text-xl font-extrabold text-slate-900 mt-2">{formatCurrency(bucket.amount)}</p>
                  <p className="text-slate-400 text-xs mt-0.5">{bucket.count} invoice{bucket.count !== 1 ? 's' : ''}</p>
                </div>
              );
            })}
          </div>

          {/* Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-5 py-3 text-slate-500 font-semibold uppercase text-xs tracking-wide">Aging Bucket</th>
                  <th className="text-right px-5 py-3 text-slate-500 font-semibold uppercase text-xs tracking-wide">Invoices</th>
                  <th className="text-right px-5 py-3 text-slate-500 font-semibold uppercase text-xs tracking-wide">Amount</th>
                  <th className="text-right px-5 py-3 text-slate-500 font-semibold uppercase text-xs tracking-wide">% of Total</th>
                </tr>
              </thead>
              <tbody>
                {BUCKETS.map(({ key, label, color }) => {
                  const bucket = data.buckets?.[key] ?? { count: 0, amount: 0 };
                  const pct = data.total > 0 ? ((bucket.amount / data.total) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={key} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>{label}</span>
                      </td>
                      <td className="px-5 py-4 text-right text-slate-600">{bucket.count}</td>
                      <td className="px-5 py-4 text-right text-slate-900 font-semibold">{formatCurrency(bucket.amount)}</td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-slate-400 text-xs w-10 text-right">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50">
                  <td className="px-5 py-4 text-slate-800 font-bold">Total</td>
                  <td className="px-5 py-4 text-right text-slate-700 font-bold">{totalCount}</td>
                  <td className="px-5 py-4 text-right text-violet-700 font-bold text-base">{formatCurrency(data.total)}</td>
                  <td className="px-5 py-4 text-right text-slate-400 text-xs">100%</td>
                </tr>
              </tbody>
            </table>
          </div>

          {totalCount === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-slate-300">
              <FileText className="w-10 h-10 mb-3" />
              <p className="text-slate-400 text-sm">No outstanding invoices</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
