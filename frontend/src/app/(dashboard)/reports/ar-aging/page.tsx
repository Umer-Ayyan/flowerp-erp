'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

const BUCKETS = [
  { key: 'current',  label: 'Current' },
  { key: '1_30',     label: '1–30 Days' },
  { key: '31_60',    label: '31–60 Days' },
  { key: '61_90',    label: '61–90 Days' },
  { key: 'over_90',  label: 'Over 90 Days' },
];

export default function ARAgingPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['ar-aging'],
    queryFn: () => api.get('/reporting/reports/ar-aging').then(r => r.data),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Accounts Receivable Aging</h1>
        <p className="text-gray-400 text-sm mt-1">Outstanding invoices grouped by age</p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>
      )}

      {isError && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 text-sm">
          Failed to load AR aging report. Please try again.
        </div>
      )}

      {data && (
        <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="text-left px-5 py-3 text-gray-400 font-semibold uppercase text-xs tracking-wide">Aging Bucket</th>
                <th className="text-right px-5 py-3 text-gray-400 font-semibold uppercase text-xs tracking-wide">Invoice Count</th>
                <th className="text-right px-5 py-3 text-gray-400 font-semibold uppercase text-xs tracking-wide">Amount</th>
              </tr>
            </thead>
            <tbody>
              {BUCKETS.map(({ key, label }) => {
                const bucket = data.buckets?.[key] ?? { count: 0, amount: 0 };
                return (
                  <tr key={key} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-5 py-4 text-white font-medium">{label}</td>
                    <td className="px-5 py-4 text-right text-gray-300">{bucket.count}</td>
                    <td className="px-5 py-4 text-right text-gray-100 font-semibold">{formatCurrency(bucket.amount)}</td>
                  </tr>
                );
              })}
              <tr className="bg-white/5">
                <td className="px-5 py-4 text-white font-bold">Total</td>
                <td className="px-5 py-4 text-right text-gray-300 font-bold">
                  {BUCKETS.reduce((sum, { key }) => sum + (data.buckets?.[key]?.count ?? 0), 0)}
                </td>
                <td className="px-5 py-4 text-right text-violet-400 font-bold text-base">{formatCurrency(data.total)}</td>
              </tr>
            </tbody>
          </table>
          {data.generated_at && (
            <p className="text-xs text-gray-500 px-5 py-2 border-t border-white/5">
              Generated: {new Date(data.generated_at).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
