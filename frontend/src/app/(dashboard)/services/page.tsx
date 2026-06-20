"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Briefcase, DollarSign, CheckCircle2, Circle, Star,
  FileText, AlertTriangle, TrendingUp, Plus, RefreshCw, ChevronRight,
} from "lucide-react";

interface Summary {
  total_jobs: number;
  total_revenue: number;
  completed_jobs: number;
  open_jobs: number;
  avg_customer_rating: number;
  active_contracts: number;
  expiring_contracts_30d: number;
  contract_value: number;
  by_status: { status: string; count: number }[];
  by_priority: { priority: string; count: number }[];
  monthly_trend: { month: string; jobs: number; revenue: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  open:          "#3b82f6",
  assigned:      "#6366f1",
  in_progress:   "#8b5cf6",
  pending_parts: "#f59e0b",
  completed:     "#10b981",
  billed:        "#059669",
  cancelled:     "#6b7280",
};

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "#ef4444",
  high:   "#f97316",
  medium: "#f59e0b",
  low:    "#3b82f6",
};

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className="w-4 h-4"
          style={{ color: s <= Math.round(rating) ? "#f59e0b" : "#374151" }}
          fill={s <= Math.round(rating) ? "#f59e0b" : "none"}
        />
      ))}
      <span className="ml-1 text-sm text-gray-400">{rating.toFixed(1)}</span>
    </div>
  );
}

export default function ServicesDashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/services/reports/summary", { params: { days: 30 } });
      setSummary(data);
    } catch {
      toast.error("Failed to load services summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const fmt = (n: number) =>
    n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(2)}M`
      : n >= 1_000
      ? `$${(n / 1_000).toFixed(1)}K`
      : `$${n.toFixed(0)}`;

  const maxJobs = Math.max(...(summary?.monthly_trend.map((m) => m.jobs) ?? [1]));
  const maxRev  = Math.max(...(summary?.monthly_trend.map((m) => m.revenue) ?? [1]));
  const maxSt   = Math.max(...(summary?.by_status.map((s) => s.count) ?? [1]));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-violet-400" /> Services
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Service jobs and contract management</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => router.push("/services/job-cards")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #8b5cf6, #7c3aed)" }}
          >
            <Plus className="w-4 h-4" /> New Job Card
          </button>
          <button
            onClick={() => router.push("/services/contracts")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white border border-white/10 hover:border-white/20 transition-colors"
          >
            <FileText className="w-4 h-4" /> New Contract
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Jobs", value: summary?.total_jobs ?? 0, icon: Briefcase, color: "#8b5cf6", fmt: (v: number) => v.toString() },
          { label: "Total Revenue", value: summary?.total_revenue ?? 0, icon: DollarSign, color: "#10b981", fmt },
          { label: "Completed Jobs", value: summary?.completed_jobs ?? 0, icon: CheckCircle2, color: "#059669", fmt: (v: number) => v.toString() },
          { label: "Open Jobs", value: summary?.open_jobs ?? 0, icon: Circle, color: "#3b82f6", fmt: (v: number) => v.toString() },
          { label: "Avg Rating", value: summary?.avg_customer_rating ?? 0, icon: Star, color: "#f59e0b", fmt: (v: number) => `${v.toFixed(1)}/5` },
          { label: "Active Contracts", value: summary?.active_contracts ?? 0, icon: FileText, color: "#6366f1", fmt: (v: number) => v.toString() },
          { label: "Expiring (30d)", value: summary?.expiring_contracts_30d ?? 0, icon: AlertTriangle, color: "#f97316", fmt: (v: number) => v.toString() },
          { label: "Contract Value", value: summary?.contract_value ?? 0, icon: TrendingUp, color: "#06b6d4", fmt },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border p-5" style={{ background: `${kpi.color}0a`, borderColor: `${kpi.color}25` }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-gray-500 uppercase tracking-wider">{kpi.label}</p>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${kpi.color}20` }}>
                  <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                </div>
              </div>
              <p className="text-2xl font-bold" style={{ color: kpi.color }}>{kpi.fmt(kpi.value)}</p>
            </div>
          );
        })}
      </div>

      {/* Avg Rating display */}
      {(summary?.avg_customer_rating ?? 0) > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5">
          <Star className="w-5 h-5 text-amber-400" fill="#f59e0b" />
          <span className="text-sm text-gray-300">Average Customer Rating</span>
          <StarRating rating={summary?.avg_customer_rating ?? 0} />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* By Status */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Jobs by Status</h3>
          <div className="space-y-3">
            {(summary?.by_status ?? []).map((s) => {
              const color = STATUS_COLORS[s.status] ?? "#6b7280";
              return (
                <div key={s.status}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400 capitalize">{s.status.replace(/_/g, " ")}</span>
                    <span style={{ color }}>{s.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/5">
                    <div className="h-2 rounded-full" style={{ width: `${(s.count / maxSt) * 100}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* By Priority */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Jobs by Priority</h3>
          <div className="space-y-3">
            {(summary?.by_priority ?? []).map((p) => {
              const color = PRIORITY_COLORS[p.priority] ?? "#6b7280";
              return (
                <div key={p.priority} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                    <span className="text-sm text-gray-300 capitalize">{p.priority}</span>
                  </div>
                  <span className="text-sm font-semibold px-2 py-0.5 rounded-full" style={{ color, background: `${color}20` }}>
                    {p.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Trend */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Monthly Trend</h3>
          <div className="flex items-end gap-1.5 h-32">
            {(summary?.monthly_trend ?? []).slice(-12).map((m) => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                <div className="relative w-full flex items-end justify-center gap-0.5" style={{ height: "100px" }}>
                  <div
                    className="flex-1 rounded-t-sm transition-all"
                    style={{
                      height: `${Math.max((m.jobs / maxJobs) * 100, 4)}%`,
                      background: "#8b5cf6",
                    }}
                    title={`${m.jobs} jobs`}
                  />
                  <div
                    className="flex-1 rounded-t-sm transition-all"
                    style={{
                      height: `${Math.max((m.revenue / maxRev) * 100, 4)}%`,
                      background: "#10b981",
                    }}
                    title={`$${m.revenue.toLocaleString()}`}
                  />
                </div>
                <span className="text-[8px] text-gray-600">{m.month.slice(5)}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-4 mt-2">
            <span className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="w-2 h-2 rounded-sm bg-violet-500" /> Jobs
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="w-2 h-2 rounded-sm bg-emerald-500" /> Revenue
            </span>
          </div>
        </div>
      </div>

      {/* Quick Nav */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Job Cards", href: "/services/job-cards", icon: Briefcase, color: "#8b5cf6" },
          { label: "Contracts", href: "/services/contracts", icon: FileText, color: "#6366f1" },
          { label: "Reports", href: "/services/reports", icon: TrendingUp, color: "#10b981" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.href}
              onClick={() => router.push(item.href)}
              className="flex items-center justify-between p-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04] transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${item.color}20` }}>
                  <Icon className="w-4 h-4" style={{ color: item.color }} />
                </div>
                <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">{item.label}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
