"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BarChart3, Briefcase, DollarSign, CheckCircle, Clock, Star, FileText, AlertTriangle, Loader2 } from "lucide-react";

interface Summary {
  total_jobs: number; total_revenue: number; completed_jobs: number;
  open_jobs: number; avg_rating: number; active_contracts: number;
  expiring_contracts: number; contract_value: number;
  by_status: { status: string; count: number }[];
  by_priority: { priority: string; count: number }[];
  monthly_trend: { month: string; jobs: number; revenue: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  open: "bg-blue-500", assigned: "bg-indigo-500", in_progress: "bg-violet-500",
  pending_parts: "bg-amber-500", completed: "bg-emerald-500",
  billed: "bg-green-500", cancelled: "bg-gray-500",
};
const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-500", high: "bg-orange-500", medium: "bg-amber-500", low: "bg-blue-500",
};

function KPI({ label, value, sub, color, icon: Icon }: any) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-gray-400 text-sm">{label}</span>
        <div className={`p-2 rounded-xl ${color}`}>
          <Icon className="w-4 h-4 text-[#101828]" />
        </div>
      </div>
      <p className="text-2xl font-extrabold text-[#101828]">{value}</p>
      {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

export default function ServicesReportsPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get(`/services/reports/summary?days=${days}`);
      setData(d);
    } catch { }
    setLoading(false);
  };

  useEffect(() => { load(); }, [days]);

  const fmt = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n);
  const maxJobs = data ? Math.max(...data.monthly_trend.map(m => m.jobs), 1) : 1;
  const maxRev = data ? Math.max(...data.monthly_trend.map(m => m.revenue), 1) : 1;
  const totalByStatus = data?.by_status.reduce((s, r) => s + r.count, 0) || 1;
  const totalByPriority = data?.by_priority.reduce((s, r) => s + r.count, 0) || 1;

  if (loading) return (
    <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-[#FF5A00]" /></div>
  );

  if (!data) return <div className="p-8 text-gray-500">No data</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#101828] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#FF5A00]" /> Services Reports
          </h1>
          <p className="text-gray-500 text-sm">Performance analytics & trends</p>
        </div>
        <select value={days} onChange={e => setDays(Number(e.target.value))}
          className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
          {[7,30,90,365].map(d => <option key={d} value={d} className="bg-white">Last {d} days</option>)}
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Total Jobs" value={data.total_jobs} icon={Briefcase} color="bg-blue-500/20" />
        <KPI label="Revenue" value={`PKR ${fmt(data.total_revenue)}`} icon={DollarSign} color="bg-emerald-500/20" />
        <KPI label="Completed" value={data.completed_jobs} sub={`${Math.round(data.completed_jobs / Math.max(data.total_jobs,1) * 100)}% completion rate`} icon={CheckCircle} color="bg-violet-500/20" />
        <KPI label="Open Jobs" value={data.open_jobs} icon={Clock} color="bg-amber-500/20" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Avg Rating" value={data.avg_rating} icon={Star} color="bg-yellow-500/20" />
        <KPI label="Active Contracts" value={data.active_contracts} sub={`PKR ${fmt(data.contract_value)} value`} icon={FileText} color="bg-cyan-500/20" />
        <KPI label="Expiring Soon" value={data.expiring_contracts} sub="Next 30 days" icon={AlertTriangle} color="bg-red-500/20" />
        <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-5 flex flex-col justify-center">
          <p className="text-gray-400 text-xs mb-1">Avg Revenue / Job</p>
          <p className="text-xl font-bold text-[#101828]">PKR {fmt(data.total_revenue / Math.max(data.completed_jobs, 1))}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* By Status */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-5">
          <h3 className="text-[#101828] font-bold mb-4">Jobs by Status</h3>
          <div className="space-y-3">
            {data.by_status.map(r => (
              <div key={r.status}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700 capitalize">{r.status.replace("_", " ")}</span>
                  <span className="text-gray-400">{r.count}</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div className={`h-2 rounded-full ${STATUS_COLORS[r.status] ?? "bg-gray-500"}`}
                    style={{ width: `${Math.round(r.count / totalByStatus * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* By Priority */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-5">
          <h3 className="text-[#101828] font-bold mb-4">Open Jobs by Priority</h3>
          <div className="space-y-3">
            {data.by_priority.map(r => (
              <div key={r.priority}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700 capitalize">{r.priority}</span>
                  <span className="text-gray-400">{r.count}</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div className={`h-2 rounded-full ${PRIORITY_COLORS[r.priority] ?? "bg-gray-500"}`}
                    style={{ width: `${Math.round(r.count / totalByPriority * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rating */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-5 flex flex-col items-center justify-center text-center">
          <p className="text-gray-400 text-sm mb-2">Customer Satisfaction</p>
          <p className="text-6xl font-extrabold text-[#101828]">{data.avg_rating}</p>
          <div className="flex gap-1 mt-2">
            {[1,2,3,4,5].map(s => (
              <Star key={s} className={`w-6 h-6 ${s <= Math.round(data.avg_rating) ? "text-[#FF5A00] fill-[#FF5A00]" : "text-gray-300"}`} />
            ))}
          </div>
          <p className="text-gray-500 text-xs mt-2">Average from {data.completed_jobs} completed jobs</p>
        </div>
      </div>

      {/* Monthly Trend */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-card p-6">
        <h3 className="text-[#101828] font-bold mb-6">Monthly Trend — Jobs & Revenue</h3>
        <div className="flex items-end gap-3 h-48">
          {data.monthly_trend.map(m => (
            <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full flex items-end gap-1 justify-center" style={{ height: "160px" }}>
                <div className="w-5 rounded-t-md bg-blue-500/70 transition-all"
                  style={{ height: `${Math.round(m.jobs / maxJobs * 140)}px` }}
                  title={`${m.jobs} jobs`} />
                <div className="w-5 rounded-t-md bg-emerald-500/70 transition-all"
                  style={{ height: `${Math.round(m.revenue / maxRev * 140)}px` }}
                  title={`PKR ${fmt(m.revenue)}`} />
              </div>
              <span className="text-gray-500 text-[10px] text-center">{m.month.split(" ")[0]}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500/70 inline-block" /> Jobs Created</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500/70 inline-block" /> Revenue</span>
        </div>
      </div>
    </div>
  );
}
