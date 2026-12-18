'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import Link from 'next/link';
import {
  Package, AlertTriangle, ShieldAlert, FlaskConical,
  Thermometer, Clock, CheckCircle2, XCircle,
} from 'lucide-react';

function expiryColor(daysLeft: number | null) {
  if (daysLeft === null) return 'text-gray-400';
  if (daysLeft <= 30) return 'text-red-400';
  if (daysLeft <= 60) return 'text-orange-400';
  if (daysLeft <= 90) return 'text-yellow-400';
  return 'text-green-400';
}

function expiryDot(daysLeft: number | null) {
  if (daysLeft === null) return 'bg-gray-500';
  if (daysLeft <= 30) return 'bg-red-500';
  if (daysLeft <= 60) return 'bg-orange-500';
  if (daysLeft <= 90) return 'bg-yellow-500';
  return 'bg-green-500';
}

export default function PharmaDashboard() {
  const { data: dash, isLoading } = useQuery({
    queryKey: ['pharma-dashboard'],
    queryFn: () => api.get('/pharma/dashboard'),
  });

  const d = dash?.data;

  const kpis = [
    {
      label: 'Total Batches',
      value: d?.total_batches ?? '—',
      icon: Package,
      color: 'text-violet-400',
      bg: 'bg-violet-900/30',
      href: '/pharma/batches',
    },
    {
      label: 'Expiring in 30 Days',
      value: d?.expiring_30 ?? '—',
      icon: AlertTriangle,
      color: 'text-red-400',
      bg: 'bg-red-900/30',
      href: '/pharma/batches',
    },
    {
      label: 'Expiring in 90 Days',
      value: d?.expiring_90 ?? '—',
      icon: Clock,
      color: 'text-orange-400',
      bg: 'bg-orange-900/30',
      href: '/pharma/batches',
    },
    {
      label: 'Active Recalls',
      value: d?.active_recalls ?? '—',
      icon: ShieldAlert,
      color: 'text-rose-400',
      bg: 'bg-rose-900/30',
      href: '/pharma/recalls',
    },
  ];

  const qcResultIcon = (result: string) => {
    if (result === 'pass') return <CheckCircle2 size={14} className="text-green-400" />;
    if (result === 'fail') return <XCircle size={14} className="text-red-400" />;
    return <AlertTriangle size={14} className="text-yellow-400" />;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Pharmaceutical</h1>
          <p className="text-slate-400 text-sm mt-1">Batch tracking, expiry alerts, DRAP compliance, recalls &amp; cold chain</p>
        </div>
        <div className="flex gap-2">
          <Link href="/pharma/batches">
            <button className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors">
              + New Batch
            </button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href}>
            <div className={`${k.bg} border border-gray-200 rounded-xl p-5 hover:border-gray-200 transition-colors cursor-pointer`}>
              <div className="flex items-center gap-2 mb-3">
                <k.icon className={k.color} size={18} />
                <span className="text-slate-400 text-xs">{k.label}</span>
              </div>
              <div className={`text-3xl font-bold ${k.color}`}>
                {isLoading ? <span className="text-slate-500 text-lg">loading...</span> : k.value}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expiry Timeline */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[#101828] font-semibold flex items-center gap-2">
              <Clock size={16} className="text-orange-400" /> Expiry Timeline (Next 90 Days)
            </h2>
            <Link href="/pharma/batches" className="text-violet-400 text-xs hover:text-violet-300">View all</Link>
          </div>

          {/* Legend */}
          <div className="flex gap-4 mb-3 text-xs">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> &lt;30 days</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500 inline-block" /> 30-60 days</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" /> 60-90 days</span>
          </div>

          {isLoading ? (
            <div className="text-slate-500 text-sm py-4 text-center">Loading...</div>
          ) : d?.expiring_items?.length === 0 ? (
            <div className="text-slate-500 text-sm py-4 text-center">No items expiring in 90 days</div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(d?.expiring_items || []).map((item: any) => (
                <div key={item.id} className="flex items-center gap-3 py-2 border-b border-gray-200">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${expiryDot(item.days_left)}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[#101828] text-sm font-medium truncate">{item.product_name}</div>
                    <div className="text-slate-400 text-xs">{item.batch_number} · {item.category}</div>
                  </div>
                  <div className={`text-sm font-semibold flex-shrink-0 ${expiryColor(item.days_left)}`}>
                    {item.days_left}d
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent QC Checks */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[#101828] font-semibold flex items-center gap-2">
              <FlaskConical size={16} className="text-blue-400" /> Recent Quality Checks
            </h2>
            <Link href="/pharma/quality" className="text-violet-400 text-xs hover:text-violet-300">View all</Link>
          </div>
          {isLoading ? (
            <div className="text-slate-500 text-sm py-4 text-center">Loading...</div>
          ) : d?.recent_qc?.length === 0 ? (
            <div className="text-slate-500 text-sm py-4 text-center">No quality checks recorded</div>
          ) : (
            <div className="space-y-0 max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-slate-400 text-xs">
                    <th className="text-left pb-2">Product</th>
                    <th className="text-left pb-2">Date</th>
                    <th className="text-left pb-2">By</th>
                    <th className="text-left pb-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {(d?.recent_qc || []).map((q: any) => (
                    <tr key={q.id} className="border-t border-gray-200">
                      <td className="py-2 text-[#101828] text-xs truncate max-w-[120px]">{q.product_name || '—'}</td>
                      <td className="py-2 text-slate-400 text-xs">{q.check_date}</td>
                      <td className="py-2 text-slate-400 text-xs truncate max-w-[80px]">{q.checked_by}</td>
                      <td className="py-2">
                        <span className={`flex items-center gap-1 text-xs font-medium ${
                          q.result === 'pass' ? 'text-green-400' :
                          q.result === 'fail' ? 'text-red-400' : 'text-yellow-400'
                        }`}>
                          {qcResultIcon(q.result)} {q.result}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { href: '/pharma/batches', label: 'Batch / Lot Tracking', icon: Package, color: 'text-violet-400' },
          { href: '/pharma/formulas', label: 'Drug Formulas', icon: FlaskConical, color: 'text-blue-400' },
          { href: '/pharma/quality', label: 'Quality Control', icon: CheckCircle2, color: 'text-green-400' },
          { href: '/pharma/recalls', label: 'Recall Management', icon: ShieldAlert, color: 'text-rose-400' },
          { href: '/pharma/cold-chain', label: 'Cold Chain', icon: Thermometer, color: 'text-cyan-400' },
        ].map((link) => (
          <Link key={link.href} href={link.href}>
            <div className="bg-white border border-gray-200 rounded-xl p-4 hover:border-gray-200 transition-colors cursor-pointer text-center">
              <link.icon className={`${link.color} mx-auto mb-2`} size={20} />
              <div className="text-[#101828] text-xs font-medium">{link.label}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
