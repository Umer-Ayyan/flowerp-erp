"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Package, DollarSign, TrendingDown, Wrench, AlertTriangle,
  ShieldAlert, Plus, RefreshCw, ChevronRight, BarChart3, Calendar,
} from "lucide-react";

interface Summary {
  total_assets: number;
  total_purchase_value: number;
  total_current_value: number;
  total_depreciation_percent: number;
  upcoming_maintenance_30d: number;
  overdue_maintenance: number;
  warranty_expiring_30d: number;
  by_category: { name: string; count: number }[];
  by_status: { status: string; count: number }[];
  monthly_depreciation: { month: string; amount: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  active: "#10b981",
  maintenance: "#f59e0b",
  idle: "#3b82f6",
  disposed: "#ef4444",
  sold: "#6b7280",
};

export default function AssetsDashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/assets/reports/summary");
      setSummary(data);
    } catch {
      toast.error("Failed to load assets summary");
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

  const maxCat = Math.max(...(summary?.by_category.map(c => c.count) ?? [1]));
  const maxDep = Math.max(...(summary?.monthly_depreciation.map(d => d.amount) ?? [1]));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Assets",
      value: summary?.total_assets ?? 0,
      icon: Package,
      color: "#6366f1",
      fmt: (v: number) => v.toString(),
    },
    {
      label: "Purchase Value",
      value: summary?.total_purchase_value ?? 0,
      icon: DollarSign,
      color: "#10b981",
      fmt: fmt,
    },
    {
      label: "Current Value",
      value: summary?.total_current_value ?? 0,
      icon: TrendingDown,
      color: "#3b82f6",
      fmt: fmt,
    },
    {
      label: "Depreciation",
      value: summary?.total_depreciation_percent ?? 0,
      icon: BarChart3,
      color: "#f59e0b",
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
    {
      label: "Upcoming Maintenance",
      value: summary?.upcoming_maintenance_30d ?? 0,
      icon: Wrench,
      color: "#a78bfa",
      fmt: (v: number) => v.toString(),
    },
    {
      label: "Overdue Maintenance",
      value: summary?.overdue_maintenance ?? 0,
      icon: AlertTriangle,
      color: "#ef4444",
      fmt: (v: number) => v.toString(),
    },
    {
      label: "Warranty Expiring",
      value: summary?.warranty_expiring_30d ?? 0,
      icon: ShieldAlert,
      color: "#f97316",
      fmt: (v: number) => v.toString(),
    },
    {
      label: "Next 30 Days",
      value: summary?.upcoming_maintenance_30d ?? 0,
      icon: Calendar,
      color: "#06b6d4",
      fmt: (v: number) => `${v} tasks`,
    },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Package className="w-6 h-6 text-indigo-400" /> Assets Management
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Overview of all company assets</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => router.push("/assets/register")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)" }}
          >
            <Plus className="w-4 h-4" /> Add Asset
          </button>
          <button
            onClick={() => router.push("/assets/depreciation")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white border border-white/10 hover:border-white/20 transition-colors"
          >
            <TrendingDown className="w-4 h-4" /> Run Depreciation
          </button>
          <button
            onClick={() => router.push("/assets/maintenance")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white border border-white/10 hover:border-white/20 transition-colors"
          >
            <Wrench className="w-4 h-4" /> Schedule Maintenance
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl border p-5"
              style={{ background: `${k.color}0a`, borderColor: `${k.color}25` }}
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-gray-500 uppercase tracking-wider">{k.label}</p>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${k.color}20` }}>
                  <Icon className="w-4 h-4" style={{ color: k.color }} />
                </div>
              </div>
              <p className="text-2xl font-bold" style={{ color: k.color }}>{k.fmt(k.value)}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* By Category */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Assets by Category</h3>
          <div className="space-y-3">
            {(summary?.by_category ?? []).map((cat) => (
              <div key={cat.name}>
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span>{cat.name}</span>
                  <span>{cat.count}</span>
                </div>
                <div className="h-2 rounded-full bg-white/5">
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{
                      width: `${(cat.count / maxCat) * 100}%`,
                      background: "linear-gradient(90deg, #6366f1, #818cf8)",
                    }}
                  />
                </div>
              </div>
            ))}
            {(summary?.by_category ?? []).length === 0 && (
              <p className="text-gray-600 text-sm text-center py-4">No data</p>
            )}
          </div>
        </div>

        {/* By Status */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Assets by Status</h3>
          <div className="space-y-3">
            {(summary?.by_status ?? []).map((s) => (
              <div key={s.status} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: STATUS_COLORS[s.status] ?? "#6b7280" }}
                  />
                  <span className="text-sm text-gray-300 capitalize">{s.status.replace(/_/g, " ")}</span>
                </div>
                <span
                  className="text-sm font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    color: STATUS_COLORS[s.status] ?? "#6b7280",
                    background: `${STATUS_COLORS[s.status] ?? "#6b7280"}20`,
                  }}
                >
                  {s.count}
                </span>
              </div>
            ))}
            {(summary?.by_status ?? []).length === 0 && (
              <p className="text-gray-600 text-sm text-center py-4">No data</p>
            )}
          </div>
        </div>

        {/* Monthly Depreciation */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-4">Monthly Depreciation</h3>
          <div className="flex items-end gap-1.5 h-32">
            {(summary?.monthly_depreciation ?? []).slice(-12).map((d) => (
              <div key={d.month} className="flex-1 flex flex-col items-center gap-1 group">
                <div className="relative w-full flex items-end justify-center" style={{ height: "100px" }}>
                  <div
                    className="w-full rounded-t-sm transition-all group-hover:opacity-80"
                    style={{
                      height: `${(d.amount / maxDep) * 100}%`,
                      minHeight: "4px",
                      background: "linear-gradient(180deg, #f59e0b, #d97706)",
                    }}
                  />
                </div>
                <span className="text-[9px] text-gray-600 text-center" style={{ fontSize: "8px" }}>
                  {d.month.slice(5)}
                </span>
              </div>
            ))}
            {(summary?.monthly_depreciation ?? []).length === 0 && (
              <p className="text-gray-600 text-sm text-center w-full py-4">No data</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Asset Register", href: "/assets/register", icon: Package, color: "#6366f1" },
          { label: "Categories", href: "/assets/categories", icon: BarChart3, color: "#10b981" },
          { label: "Depreciation", href: "/assets/depreciation", icon: TrendingDown, color: "#f59e0b" },
          { label: "Maintenance", href: "/assets/maintenance", icon: Wrench, color: "#ef4444" },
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
