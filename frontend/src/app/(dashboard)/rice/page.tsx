"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Package, ShoppingCart, TrendingUp, Layers } from "lucide-react";

interface RiceDashboard {
  total_paddy_kg: number;
  total_rice_bags: number;
  pending_orders: number;
  revenue_this_month: number;
}

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-700/60 bg-white p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm text-slate-400">{title}</p>
          <p className="text-2xl font-bold text-[#101828]">{value}</p>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`p-2.5 rounded-xl ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function RiceDashboardPage() {
  const { data, isLoading } = useQuery<RiceDashboard>({
    queryKey: ["rice-dashboard"],
    queryFn: async () => {
      const res = await api.get("/rice/dashboard");
      return res.data;
    },
  });

  const fmt = (n: number) => n.toLocaleString("en-PK");
  const fmtPKR = (n: number) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="min-h-screen bg-gray-50 text-[#101828] p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#101828]">Rice Mill Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Overview of paddy, milling, stock & orders</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-2xl border border-slate-700/60 bg-white p-5 h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Total Paddy"
            value={`${fmt(data?.total_paddy_kg ?? 0)} kg`}
            subtitle="All received lots"
            icon={Layers}
            color="bg-amber-500/20 text-amber-400"
          />
          <KpiCard
            title="Rice Stock"
            value={`${fmt(data?.total_rice_bags ?? 0)} bags`}
            subtitle="Ready for sale"
            icon={Package}
            color="bg-violet-500/20 text-violet-400"
          />
          <KpiCard
            title="Pending Orders"
            value={String(data?.pending_orders ?? 0)}
            subtitle="Awaiting dispatch"
            icon={ShoppingCart}
            color="bg-blue-500/20 text-blue-400"
          />
          <KpiCard
            title="Revenue This Month"
            value={fmtPKR(data?.revenue_this_month ?? 0)}
            subtitle="Rice order revenue"
            icon={TrendingUp}
            color="bg-emerald-500/20 text-emerald-400"
          />
        </div>
      )}

      {/* Quick nav cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Paddy Lots", href: "/rice/paddy-lots", desc: "Manage incoming paddy", color: "bg-amber-600/20 border-amber-600/30 text-amber-400" },
          { label: "Milling Records", href: "/rice/milling", desc: "Track milling operations", color: "bg-violet-600/20 border-violet-600/30 text-violet-400" },
          { label: "Rice Stock", href: "/rice/stock", desc: "Grade-wise rice inventory", color: "bg-blue-600/20 border-blue-600/30 text-blue-400" },
          { label: "Orders", href: "/rice/orders", desc: "Buyer orders & dispatch", color: "bg-emerald-600/20 border-emerald-600/30 text-emerald-400" },
        ].map((card) => (
          <a
            key={card.href}
            href={card.href}
            className={`rounded-2xl border p-5 hover:opacity-90 transition-opacity ${card.color}`}
          >
            <p className="font-semibold text-[#101828]">{card.label}</p>
            <p className="text-sm text-slate-400 mt-1">{card.desc}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
