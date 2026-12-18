"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Package, ShoppingCart, AlertTriangle, TrendingUp } from "lucide-react";
import Link from "next/link";

export default function SteelDashboard() {
  const { data: stats } = useQuery({ queryKey: ["steel-dashboard"], queryFn: () => api.get("/steel/dashboard").then(r => r.data) });
  const { data: orders = [] } = useQuery({ queryKey: ["steel-orders-recent"], queryFn: () => api.get("/steel/orders?limit=8").then(r => r.data) });
  const { data: lowStock = [] } = useQuery({ queryKey: ["steel-low-stock"], queryFn: () => api.get("/steel/products/low-stock").then(r => r.data) });

  const s = stats || {};
  const cards = [
    { label: "Stock Value", value: `PKR ${(s.stock_value||0).toLocaleString()}`, icon: Package, color: "#101828" },
    { label: "Today's Sales", value: `PKR ${(s.today_sales||0).toLocaleString()}`, icon: TrendingUp, color: "#10b981" },
    { label: "Pending Orders", value: s.pending_orders||0, icon: ShoppingCart, color: "#FF5A00" },
    { label: "Low Stock Items", value: s.low_stock_count||0, icon: AlertTriangle, color: "#ef4444" },
  ];

  const statusColor: Record<string,string> = { pending:"bg-yellow-500/20 text-yellow-400", confirmed:"bg-blue-500/20 text-blue-400", delivered:"bg-green-500/20 text-green-400", cancelled:"bg-red-500/20 text-red-400" };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-white">Steel Trading</h1><p className="text-gray-400 text-sm mt-1">Stock, orders and trading overview</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(c => (
          <div key={c.label} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${c.color}20` }}><c.icon className="w-4 h-4" style={{ color: c.color }} /></div>
            </div>
            <p className="text-2xl font-bold text-white">{c.value}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="font-semibold text-white text-sm">Recent Orders</h2>
            <Link href="/steel/orders" className="text-xs text-violet-400 hover:text-violet-300">View all</Link>
          </div>
          <table className="w-full">
            <thead><tr className="border-b border-white/[0.06]">{["Order #","Party","Type","Weight (kg)","Amount","Status"].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr></thead>
            <tbody>{(Array.isArray(orders) ? orders : []).map((o: any) => (
              <tr key={o.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                <td className="px-4 py-3 text-xs font-mono text-violet-400">{o.order_number}</td>
                <td className="px-4 py-3 text-sm text-white">{o.party_name}</td>
                <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${o.order_type==="sale"?"bg-green-500/20 text-green-400":"bg-blue-500/20 text-blue-400"}`}>{o.order_type}</span></td>
                <td className="px-4 py-3 text-sm text-gray-300">{o.total_weight_kg?.toLocaleString()}</td>
                <td className="px-4 py-3 text-sm text-white">PKR {o.total_amount?.toLocaleString()}</td>
                <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[o.status]||"bg-gray-500/20 text-gray-400"}`}>{o.status}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]"><h2 className="font-semibold text-white text-sm">Low Stock Alert</h2></div>
          <div className="p-4 space-y-2">
            {(Array.isArray(lowStock) ? lowStock : []).map((p: any) => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-red-500/5 border border-red-500/10">
                <div><p className="text-sm font-medium text-white">{p.name}</p><p className="text-xs text-gray-500">{p.grade} · {p.size}</p></div>
                <span className="text-sm font-bold text-red-400">{p.quantity} {p.unit}</span>
              </div>
            ))}
            {lowStock.length === 0 && <p className="text-center text-gray-500 text-sm py-4">All stock levels OK ✓</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
