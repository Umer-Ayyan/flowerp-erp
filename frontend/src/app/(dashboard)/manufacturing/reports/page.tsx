'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { BarChart3, TrendingUp, DollarSign, Package, CheckCircle, XCircle } from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-400',
  confirmed: 'bg-blue-500',
  in_progress: 'bg-yellow-500',
  completed: 'bg-green-500',
  cancelled: 'bg-red-400',
};

export default function ManufacturingReportsPage() {
  const [days, setDays] = useState(30);

  const { data: summary, isLoading } = useQuery({
    queryKey: ['mfg-summary', days],
    queryFn: () => api.get(`/manufacturing/reports/summary?days=${days}`).then(r => r.data),
  });

  const { data: costs } = useQuery({
    queryKey: ['mfg-costs'],
    queryFn: () => api.get('/manufacturing/reports/cost-analysis').then(r => r.data),
  });

  if (isLoading) return <div className="p-6 text-center text-gray-400">Loading reports...</div>;

  const wo = summary?.work_orders || {};
  const qc = summary?.quality || {};
  const topProducts = summary?.top_products || [];
  const trend = summary?.monthly_trend || [];
  const costList = costs || [];

  const totalWOs = Object.values(wo.by_status || {}).reduce((a: any, b: any) => a + b, 0) as number;
  const maxTrend = Math.max(...trend.map((t: any) => t.produced), 1);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Manufacturing Reports" subtitle="Production performance & cost analysis" />
        <select
          className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={days}
          onChange={e => setDays(Number(e.target.value))}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last 1 year</option>
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Work Orders', value: wo.period_total || 0, icon: BarChart3, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Units Produced', value: (wo.period_produced_qty || 0).toLocaleString(), icon: Package, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Total Cost', value: `PKR ${(wo.period_total_cost || 0).toLocaleString()}`, icon: DollarSign, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'QC Pass Rate', value: `${qc.pass_rate || 0}%`, icon: CheckCircle, color: qc.pass_rate >= 80 ? 'text-green-600' : 'text-red-600', bg: qc.pass_rate >= 80 ? 'bg-green-50' : 'bg-red-50' },
        ].map(c => (
          <div key={c.label} className="bg-white rounded-xl border p-4">
            <div className={`inline-flex p-2 rounded-lg ${c.bg} ${c.color} mb-3`}>
              <c.icon size={20} />
            </div>
            <div className={`text-2xl font-bold ${c.color}`}>{c.value}</div>
            <div className="text-xs text-gray-500 mt-1">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* WO Status Breakdown */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Work Orders by Status</h3>
          {totalWOs === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No work orders yet</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(wo.by_status || {}).map(([status, count]: [string, any]) => (
                <div key={status} className="flex items-center gap-3">
                  <div className="w-24 text-xs text-gray-500 capitalize">{status.replace('_', ' ')}</div>
                  <div className="flex-1 bg-gray-100 rounded-full h-5 relative overflow-hidden">
                    <div
                      className={`h-full rounded-full ${STATUS_COLORS[status] || 'bg-gray-400'} transition-all`}
                      style={{ width: `${(count / totalWOs) * 100}%` }}
                    />
                  </div>
                  <div className="w-8 text-right text-sm font-medium text-gray-700">{count}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quality Summary */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Quality Control Summary</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold text-gray-900">{qc.pass_rate || 0}%</div>
                <div className="text-sm text-gray-500">Overall Pass Rate</div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-green-500" />
                  <span className="text-gray-600">Passed: <strong>{(qc.total_passed || 0).toLocaleString()}</strong> units</span>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle size={14} className="text-red-500" />
                  <span className="text-gray-600">Failed: <strong>{(qc.total_failed || 0).toLocaleString()}</strong> units</span>
                </div>
              </div>
            </div>
            {/* Pass rate bar */}
            <div className="bg-gray-100 rounded-full h-4 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${(qc.pass_rate || 0) >= 80 ? 'bg-green-500' : 'bg-red-500'}`}
                style={{ width: `${qc.pass_rate || 0}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(qc.by_status || {}).map(([status, count]: [string, any]) => (
                <div key={status} className="bg-gray-50 rounded-lg p-3 text-center">
                  <div className="text-lg font-bold text-gray-900">{count}</div>
                  <div className="text-xs text-gray-500 capitalize">{status}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Production Trend */}
      {trend.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Monthly Production Trend</h3>
          <div className="flex items-end gap-3 h-40">
            {trend.map((t: any) => (
              <div key={t.month} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-xs text-gray-500">{t.produced.toLocaleString()}</div>
                <div
                  className="w-full bg-blue-500 rounded-t-md transition-all"
                  style={{ height: `${(t.produced / maxTrend) * 100}px` }}
                  title={`${t.month}: ${t.produced} units`}
                />
                <div className="text-xs text-gray-400">{t.month?.slice(5)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Products */}
      {topProducts.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Top Products by Production Volume</h3>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['Product', 'WOs', 'Produced', 'Total Cost', 'Cost/Unit'].map(h => (
                  <th key={h} className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topProducts.map((p: any, i: number) => (
                <tr key={i} className="border-b hover:bg-gray-50">
                  <td className="px-3 py-3 font-medium text-gray-900">{p.product_name}</td>
                  <td className="px-3 py-3 text-gray-600">{p.wo_count}</td>
                  <td className="px-3 py-3 text-gray-600">{p.produced.toLocaleString()}</td>
                  <td className="px-3 py-3 text-gray-600">PKR {p.total_cost.toLocaleString()}</td>
                  <td className="px-3 py-3 font-medium text-blue-600">PKR {p.cost_per_unit.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Cost Analysis */}
      {costList.length > 0 && (
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Cost Analysis — Completed Work Orders</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {['WO No', 'Product', 'Produced', 'Material', 'Machine', 'Labour', 'Overhead', 'Total', 'Per Unit'].map(h => (
                    <th key={h} className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {costList.map((c: any) => (
                  <tr key={c.wo_no} className="border-b hover:bg-gray-50">
                    <td className="px-3 py-3 font-mono font-medium text-xs">{c.wo_no}</td>
                    <td className="px-3 py-3 text-gray-900 font-medium">{c.product_name}</td>
                    <td className="px-3 py-3 text-gray-600">{c.produced_qty} {c.unit}</td>
                    <td className="px-3 py-3 text-gray-600">{c.material_cost.toLocaleString()}</td>
                    <td className="px-3 py-3 text-gray-600">{c.machine_cost.toLocaleString()}</td>
                    <td className="px-3 py-3 text-gray-600">{c.labour_cost.toLocaleString()}</td>
                    <td className="px-3 py-3 text-gray-600">{c.overhead_cost.toLocaleString()}</td>
                    <td className="px-3 py-3 font-semibold text-gray-900">{c.total_cost.toLocaleString()}</td>
                    <td className="px-3 py-3 font-bold text-blue-600">{c.cost_per_unit.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
