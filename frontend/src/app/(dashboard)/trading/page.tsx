"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Briefcase, DollarSign, TrendingUp, Package } from "lucide-react";

interface TradingDashboard {
  pipeline: {
    negotiating: number;
    confirmed: number;
    in_transit: number;
    delivered: number;
  };
  total_buy_value: number;
  total_sell_value: number;
  total_margin: number;
}

function KpiCard({ title, value, icon: Icon, color }: { title: string; value: string; icon: React.ElementType; color: string }) {
  return (
    <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm text-slate-400">{title}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl ${color}`}><Icon className="w-5 h-5" /></div>
      </div>
    </div>
  );
}

const fmtPKR = (n: number) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(n);

export default function TradingDashboardPage() {
  const { data, isLoading } = useQuery<TradingDashboard>({
    queryKey: ["trading-dashboard"],
    queryFn: async () => (await api.get("/trading/dashboard")).data,
  });

  const pipeline = data?.pipeline;

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Trading Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Import, export &amp; local trading deals overview</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-5 h-28 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard title="Total Buy Value" value={fmtPKR(data?.total_buy_value ?? 0)} icon={Package} color="bg-blue-500/20 text-blue-400" />
          <KpiCard title="Total Sell Value" value={fmtPKR(data?.total_sell_value ?? 0)} icon={DollarSign} color="bg-emerald-500/20 text-emerald-400" />
          <KpiCard title="Total Margin" value={fmtPKR(data?.total_margin ?? 0)} icon={TrendingUp} color="bg-violet-500/20 text-violet-400" />
        </div>
      )}

      {/* Deals Pipeline */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-5">
        <h2 className="font-semibold text-slate-200 mb-4">Deals Pipeline</h2>
        {isLoading ? (
          <div className="animate-pulse h-16 bg-slate-700/40 rounded-xl" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Negotiating", value: pipeline?.negotiating ?? 0, color: "text-amber-400 bg-amber-500/10 border-amber-500/20" },
              { label: "Confirmed",   value: pipeline?.confirmed ?? 0,   color: "text-blue-400 bg-blue-500/10 border-blue-500/20" },
              { label: "In Transit",  value: pipeline?.in_transit ?? 0,  color: "text-violet-400 bg-violet-500/10 border-violet-500/20" },
              { label: "Delivered",   value: pipeline?.delivered ?? 0,   color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
            ].map((stage) => (
              <div key={stage.label} className={`rounded-xl border p-4 text-center ${stage.color}`}>
                <p className="text-2xl font-bold">{stage.value}</p>
                <p className="text-xs font-medium mt-1">{stage.label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Deals", href: "/trading/deals", desc: "Import, export & local deals" },
          { label: "Payments", href: "/trading/payments", desc: "Payment tracking per deal" },
          { label: "Prices", href: "/trading/prices", desc: "Commodity market prices" },
        ].map((c) => (
          <a key={c.href} href={c.href} className="rounded-2xl border border-violet-600/30 bg-violet-600/10 p-5 hover:opacity-90 transition-opacity">
            <p className="font-semibold text-white">{c.label}</p>
            <p className="text-sm text-slate-400 mt-1">{c.desc}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
