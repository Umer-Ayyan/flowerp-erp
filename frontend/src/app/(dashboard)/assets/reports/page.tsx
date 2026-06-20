"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { BarChart3, RefreshCw, ShieldAlert, Package } from "lucide-react";

interface Summary {
  total_assets: number;
  total_purchase_value: number;
  total_current_value: number;
  total_depreciation_percent: number;
  upcoming_maintenance_30d: number;
  overdue_maintenance: number;
  warranty_expiring_30d: number;
  by_category: { name: string; count: number; value?: number }[];
  by_status: { status: string; count: number }[];
  monthly_depreciation: { month: string; amount: number }[];
  warranty_expiring_list?: { asset_code: string; name: string; warranty_expiry: string }[];
}

const STATUS_COLORS: Record<string, string> = {
  active:      "#10b981",
  maintenance: "#f59e0b",
  idle:        "#3b82f6",
  disposed:    "#ef4444",
  sold:        "#6b7280",
};

export default function AssetReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/assets/reports/summary");
      setSummary(data);
    } catch {
      toast.error("Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 0 })}`;
  const maxCat = Math.max(...(summary?.by_category.map((c) => c.count) ?? [1]));
  const maxSt  = Math.max(...(summary?.by_status.map((s) => s.count) ?? [1]));
  const maxDep = Math.max(...(summary?.monthly_depreciation.map((d) => d.amount) ?? [1]));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-indigo-400" /> Asset Reports
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Comprehensive asset analysis</p>
        </div>
        <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Assets", value: summary?.total_assets ?? 0, fmt: (v: number) => v.toString(), color: "#6366f1" },
          { label: "Purchase Value", value: summary?.total_purchase_value ?? 0, fmt, color: "#10b981" },
          { label: "Current Value", value: summary?.total_current_value ?? 0, fmt, color: "#3b82f6" },
          { label: "Total Depreciation", value: summary?.total_depreciation_percent ?? 0, fmt: (v: number) => `${v.toFixed(1)}%`, color: "#f59e0b" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border p-5" style={{ background: `${kpi.color}0a`, borderColor: `${kpi.color}25` }}>
            <p className="text-xs text-gray-500 uppercase tracking-wider">{kpi.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: kpi.color }}>{kpi.fmt(kpi.value)}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* By Status */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-5">Assets by Status</h3>
          <div className="space-y-3.5">
            {(summary?.by_status ?? []).map((s) => {
              const color = STATUS_COLORS[s.status] ?? "#6b7280";
              return (
                <div key={s.status}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-gray-300 capitalize">{s.status.replace(/_/g, " ")}</span>
                    <span style={{ color }}>{s.count}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/5">
                    <div
                      className="h-2.5 rounded-full"
                      style={{ width: `${(s.count / maxSt) * 100}%`, background: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* By Category */}
        <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
          <h3 className="text-sm font-semibold text-white mb-5">Assets by Category</h3>
          <div className="space-y-3.5">
            {(summary?.by_category ?? []).map((cat) => (
              <div key={cat.name}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-gray-300">{cat.name}</span>
                  <span className="text-indigo-400">{cat.count} assets</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/5">
                  <div
                    className="h-2.5 rounded-full"
                    style={{
                      width: `${(cat.count / maxCat) * 100}%`,
                      background: "linear-gradient(90deg, #6366f1, #818cf8)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Depreciation */}
      <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
        <h3 className="text-sm font-semibold text-white mb-5">Monthly Depreciation Trend</h3>
        <div className="flex items-end gap-2 h-40">
          {(summary?.monthly_depreciation ?? []).slice(-12).map((d) => (
            <div key={d.month} className="flex-1 flex flex-col items-center gap-1.5 group">
              <div className="relative flex w-full items-end justify-center" style={{ height: "128px" }}>
                <div
                  className="w-full rounded-t transition-all group-hover:opacity-80"
                  style={{
                    height: `${Math.max((d.amount / maxDep) * 100, 4)}%`,
                    background: "linear-gradient(180deg, #f59e0b, #b45309)",
                  }}
                />
              </div>
              <span className="text-[9px] text-gray-600 text-center whitespace-nowrap">{d.month.slice(5)}</span>
            </div>
          ))}
          {(summary?.monthly_depreciation ?? []).length === 0 && (
            <p className="text-gray-600 text-sm text-center w-full">No depreciation data</p>
          )}
        </div>
      </div>

      {/* Warranty Expiring */}
      <div className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02]">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-orange-400" />
          Warranty Expiring Soon (Next 30 Days)
          <span className="ml-1 text-xs text-orange-400 bg-orange-400/15 px-2 py-0.5 rounded-full">
            {summary?.warranty_expiring_30d ?? 0}
          </span>
        </h3>
        {(summary?.warranty_expiring_list ?? []).length > 0 ? (
          <div className="space-y-2">
            {summary!.warranty_expiring_list!.map((item, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-orange-500/5 border border-orange-500/15">
                <div className="flex items-center gap-3">
                  <Package className="w-4 h-4 text-orange-400" />
                  <div>
                    <p className="text-sm font-medium text-white">{item.name}</p>
                    <p className="text-xs text-gray-500">{item.asset_code}</p>
                  </div>
                </div>
                <span className="text-xs text-orange-400 font-medium">
                  {new Date(item.warranty_expiry).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-600 text-sm text-center py-4">No warranties expiring in the next 30 days</p>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Upcoming Maintenance (30d)", value: summary?.upcoming_maintenance_30d ?? 0, color: "#a78bfa" },
          { label: "Overdue Maintenance", value: summary?.overdue_maintenance ?? 0, color: "#ef4444" },
          { label: "Warranty Expiring (30d)", value: summary?.warranty_expiring_30d ?? 0, color: "#f97316" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border p-4" style={{ background: `${s.color}08`, borderColor: `${s.color}25` }}>
            <p className="text-xs text-gray-500 uppercase tracking-wider">{s.label}</p>
            <p className="text-3xl font-bold mt-1" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
