"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface RiceOrder {
  id: string;
  order_number: string;
  buyer_name: string;
  buyer_phone: string | null;
  variety: string | null;
  grade: string | null;
  bags_ordered: number;
  bags_delivered: number;
  price_per_bag: number;
  total_amount: number;
  status: string;
  order_date: string | null;
  delivery_date: string | null;
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  confirmed: "bg-blue-500/20 text-blue-400",
  delivered: "bg-emerald-500/20 text-emerald-400",
  paid: "bg-violet-500/20 text-violet-400",
};

const TABS = ["all", "pending", "confirmed", "delivered", "paid"];

export default function RiceOrdersPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    order_number: "",
    buyer_name: "",
    buyer_phone: "",
    variety: "",
    grade: "standard",
    bags_ordered: "",
    bags_delivered: "0",
    price_per_bag: "",
    total_amount: "",
    status: "pending",
    order_date: "",
    delivery_date: "",
  });

  const { data: orders = [], isLoading } = useQuery<RiceOrder[]>({
    queryKey: ["rice-orders"],
    queryFn: async () => (await api.get("/rice/orders")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/rice/orders", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rice-orders"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      bags_ordered: parseFloat(form.bags_ordered) || 0,
      bags_delivered: parseFloat(form.bags_delivered) || 0,
      price_per_bag: parseFloat(form.price_per_bag) || 0,
      total_amount: parseFloat(form.total_amount) || 0,
      order_date: form.order_date || null,
      delivery_date: form.delivery_date || null,
    });
  };

  const filtered = tab === "all" ? orders : orders.filter((o) => o.status === tab);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Rice Orders</h1>
          <p className="text-slate-400 text-sm mt-1">Manage buyer orders and deliveries</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> New Order
        </button>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${tab === t ? "bg-violet-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Order #</th>
              <th className="px-4 py-3 text-left font-medium">Buyer</th>
              <th className="px-4 py-3 text-left font-medium">Variety / Grade</th>
              <th className="px-4 py-3 text-right font-medium">Bags</th>
              <th className="px-4 py-3 text-right font-medium">Price / Bag</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 text-left font-medium">Order Date</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">No orders found</td></tr>
            ) : (
              filtered.map((o) => (
                <tr key={o.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{o.order_number}</td>
                  <td className="px-4 py-3">
                    <p>{o.buyer_name}</p>
                    {o.buyer_phone && <p className="text-xs text-slate-500">{o.buyer_phone}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{[o.variety, o.grade].filter(Boolean).join(" / ") || "—"}</td>
                  <td className="px-4 py-3 text-right">{o.bags_ordered}</td>
                  <td className="px-4 py-3 text-right">PKR {o.price_per_bag.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {o.total_amount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-400">{o.order_date ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[o.status] ?? "bg-slate-500/20 text-slate-400"}`}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Rice Order</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Order Number", "order_number", "text"],
                ["Buyer Name", "buyer_name", "text"],
                ["Buyer Phone", "buyer_phone", "text"],
                ["Variety", "variety", "text"],
                ["Bags Ordered", "bags_ordered", "number"],
                ["Price per Bag (PKR)", "price_per_bag", "number"],
                ["Total Amount (PKR)", "total_amount", "number"],
                ["Order Date", "order_date", "date"],
                ["Delivery Date", "delivery_date", "date"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "order_number" || key === "buyer_name"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Grade</label>
                <select value={form.grade} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["premium", "standard", "broken"].map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["pending", "confirmed", "delivered", "paid"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="flex-1 border border-slate-600 text-slate-300 rounded-xl py-2 text-sm hover:bg-slate-800">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 bg-violet-600 hover:bg-violet-500 text-white rounded-xl py-2 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
