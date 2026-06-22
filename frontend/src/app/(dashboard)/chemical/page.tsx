"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { FlaskConical, AlertTriangle, ShoppingCart, Factory } from "lucide-react";

interface ChemDashboard {
  total_products: number;
  low_stock_products: number;
  pending_orders: number;
  active_batches: number;
}

function KpiCard({ title, value, subtitle, icon: Icon, color, warn }: {
  title: string; value: string; subtitle?: string; icon: React.ElementType; color: string; warn?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-5 ${warn ? "border-red-500/30 bg-red-500/5" : "border-slate-700/60 bg-slate-800/50"}`}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm text-slate-400">{title}</p>
          <p className={`text-2xl font-bold ${warn ? "text-red-400" : "text-white"}`}>{value}</p>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`p-2.5 rounded-xl ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function ChemicalDashboardPage() {
  const { data, isLoading } = useQuery<ChemDashboard>({
    queryKey: ["chemical-dashboard"],
    queryFn: async () => (await api.get("/chemical/dashboard")).data,
  });

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Chemical / Paint Dashboard</h1>
        <p className="text-slate-400 text-sm mt-1">Production, inventory & order overview</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-5 h-28 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard title="Total Products" value={String(data?.total_products ?? 0)} icon={FlaskConical} color="bg-violet-500/20 text-violet-400" />
          <KpiCard title="Low Stock Alerts" value={String(data?.low_stock_products ?? 0)} subtitle="Below minimum" icon={AlertTriangle} color="bg-red-500/20 text-red-400" warn={(data?.low_stock_products ?? 0) > 0} />
          <KpiCard title="Pending Orders" value={String(data?.pending_orders ?? 0)} icon={ShoppingCart} color="bg-blue-500/20 text-blue-400" />
          <KpiCard title="Active Batches" value={String(data?.active_batches ?? 0)} icon={Factory} color="bg-emerald-500/20 text-emerald-400" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Products", href: "/chemical/products", desc: "Chemical & paint catalog", color: "bg-violet-600/20 border-violet-600/30" },
          { label: "Production", href: "/chemical/production", desc: "Batch production records", color: "bg-blue-600/20 border-blue-600/30" },
          { label: "Orders", href: "/chemical/orders", desc: "Customer orders", color: "bg-emerald-600/20 border-emerald-600/30" },
          { label: "Raw Materials", href: "/chemical/raw-materials", desc: "Ingredient stock", color: "bg-amber-600/20 border-amber-600/30" },
        ].map((c) => (
          <a key={c.href} href={c.href} className={`rounded-2xl border p-5 hover:opacity-90 transition-opacity ${c.color}`}>
            <p className="font-semibold text-white">{c.label}</p>
            <p className="text-sm text-slate-400 mt-1">{c.desc}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
