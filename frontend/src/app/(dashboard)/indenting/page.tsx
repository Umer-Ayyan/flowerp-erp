"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FileCheck, Building2, DollarSign, TrendingUp, Clock, CheckCircle, Package, AlertCircle } from "lucide-react";
import Link from "next/link";

interface Summary {
  by_status: Record<string, number>;
  total_commission: number;
  commission_received: number;
  commission_pending: number;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-500/20 text-gray-400",
  confirmed: "bg-blue-500/20 text-blue-400",
  in_progress: "bg-yellow-500/20 text-yellow-400",
  shipped: "bg-purple-500/20 text-purple-400",
  completed: "bg-green-500/20 text-green-400",
  cancelled: "bg-red-500/20 text-red-400",
};

export default function IndentingDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    api.get("/indenting/orders/summary").then(r => r.data).then(setSummary).catch(() => {});
  }, []);

  const totalOrders = summary ? Object.values(summary.by_status).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#101828]">Indenting Dashboard</h1>
        <p className="text-gray-400 text-sm mt-1">Commission agent operations — principals, indent orders & billing</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Indents", value: totalOrders, icon: FileCheck, color: "violet" },
          { label: "Total Commission", value: `$${(summary?.total_commission || 0).toLocaleString()}`, icon: DollarSign, color: "blue" },
          { label: "Received", value: `$${(summary?.commission_received || 0).toLocaleString()}`, icon: CheckCircle, color: "green" },
          { label: "Pending", value: `$${(summary?.commission_pending || 0).toLocaleString()}`, icon: Clock, color: "yellow" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <div className={`w-10 h-10 rounded-xl bg-${color}-500/15 flex items-center justify-center mb-3`}>
              <Icon className={`w-5 h-5 text-${color}-400`} />
            </div>
            <p className="text-2xl font-bold text-[#101828]">{value}</p>
            <p className="text-xs text-gray-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Order status breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Orders by Status</h2>
          {summary && Object.entries(summary.by_status).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(summary.by_status).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[status] || "bg-gray-500/20 text-gray-400"}`}>
                    {status.replace("_", " ").toUpperCase()}
                  </span>
                  <span className="text-[#101828] font-semibold">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No orders yet</p>
          )}
        </div>

        {/* Quick links */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Quick Actions</h2>
          <div className="space-y-3">
            {[
              { href: "/indenting/orders", label: "View All Indent Orders", icon: FileCheck, desc: "Manage all buyer indent orders" },
              { href: "/indenting/principals", label: "Manage Principals", icon: Building2, desc: "Foreign principals you represent" },
              { href: "/indenting/commission", label: "Commission Report", icon: TrendingUp, desc: "Track earned & received commissions" },
            ].map(({ href, label, icon: Icon, desc }) => (
              <Link key={href} href={href}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                <div className="w-9 h-9 rounded-lg bg-violet-500/15 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-violet-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#101828] group-hover:text-violet-300 transition-colors">{label}</p>
                  <p className="text-xs text-gray-500">{desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
