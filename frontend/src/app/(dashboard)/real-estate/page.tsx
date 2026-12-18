"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Building2, Home, CheckCircle, TrendingUp, AlertTriangle } from "lucide-react";
import Link from "next/link";

export default function RealEstateDashboard() {
  const { data: stats } = useQuery({ queryKey: ["re-dashboard"], queryFn: () => api.get("/real-estate/dashboard").then(r => r.data) });
  const { data: overdue = [] } = useQuery({ queryKey: ["re-overdue"], queryFn: () => api.get("/real-estate/installments/overdue").then(r => r.data).catch(() => []) });

  const s = stats || {};
  const cards = [
    { label: "Total Units", value: s.total_units || 0, icon: Building2, color: "#101828" },
    { label: "Available", value: s.available_units || 0, icon: Home, color: "#10b981" },
    { label: "Booked / Sold", value: s.booked_units || 0, icon: CheckCircle, color: "#3b82f6" },
    { label: "Monthly Collection", value: `PKR ${(s.monthly_collection || 0).toLocaleString()}`, icon: TrendingUp, color: "#FF5A00" },
  ];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">Real Estate</h1><p className="text-gray-400 text-sm mt-1">Properties, units and booking management</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(c => (
          <div key={c.label} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${c.color}20` }}><c.icon className="w-4 h-4" style={{ color: c.color }} /></div>
            <p className="text-2xl font-bold text-white">{c.value}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="font-semibold text-white text-sm">Quick Links</h2></div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: "/real-estate/properties", label: "Properties", icon: Building2 },
              { href: "/real-estate/units", label: "Units", icon: Home },
              { href: "/real-estate/bookings", label: "Bookings", icon: CheckCircle },
            ].map(l => (
              <Link key={l.href} href={l.href} className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] transition-all group">
                <l.icon className="w-4 h-4 text-violet-400" />
                <span className="text-sm text-gray-300 group-hover:text-white">{l.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <h2 className="font-semibold text-white text-sm">Overdue Installments ({(overdue as any[]).length})</h2>
          </div>
          <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
            {(overdue as any[]).map((inst: any) => (
              <div key={inst.id} className="flex items-center justify-between p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                <div><p className="text-sm text-white font-medium">{inst.customer_name}</p><p className="text-xs text-gray-500">Due: {inst.due_date}</p></div>
                <span className="text-sm font-bold text-red-400">PKR {inst.amount?.toLocaleString()}</span>
              </div>
            ))}
            {(overdue as any[]).length === 0 && <p className="text-center text-gray-500 text-sm py-4">No overdue installments ✓</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
