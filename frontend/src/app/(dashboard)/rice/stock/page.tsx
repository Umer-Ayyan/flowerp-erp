"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface RiceStock {
  id: string;
  variety: string;
  grade: string;
  quantity_bags: number;
  bag_weight_kg: number;
  price_per_bag: number;
  warehouse_location: string | null;
}

const GRADE_COLORS: Record<string, string> = {
  premium: "bg-amber-500/20 text-amber-400",
  standard: "bg-blue-500/20 text-blue-400",
  broken: "bg-slate-500/20 text-slate-400",
};

export default function RiceStockPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    variety: "",
    grade: "standard",
    quantity_bags: "",
    bag_weight_kg: "50",
    price_per_bag: "",
    warehouse_location: "",
  });

  const { data: stocks = [], isLoading } = useQuery<RiceStock[]>({
    queryKey: ["rice-stock"],
    queryFn: async () => (await api.get("/rice/stock")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/rice/stock", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rice-stock"] });
      setOpen(false);
      setForm({ variety: "", grade: "standard", quantity_bags: "", bag_weight_kg: "50", price_per_bag: "", warehouse_location: "" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      quantity_bags: parseFloat(form.quantity_bags) || 0,
      bag_weight_kg: parseFloat(form.bag_weight_kg) || 50,
      price_per_bag: parseFloat(form.price_per_bag) || 0,
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Rice Stock</h1>
          <p className="text-slate-400 text-sm mt-1">Variety &amp; grade-wise milled rice inventory</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm"
        >
          <Plus className="w-4 h-4" /> Add Stock
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Variety</th>
              <th className="px-4 py-3 text-left font-medium">Grade</th>
              <th className="px-4 py-3 text-right font-medium">Bags</th>
              <th className="px-4 py-3 text-right font-medium">Bag Weight (kg)</th>
              <th className="px-4 py-3 text-right font-medium">Price / Bag</th>
              <th className="px-4 py-3 text-right font-medium">Total Value</th>
              <th className="px-4 py-3 text-left font-medium">Location</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : stocks.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">No rice stock entries</td></tr>
            ) : (
              stocks.map((s) => (
                <tr key={s.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium">{s.variety}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${GRADE_COLORS[s.grade] ?? "bg-slate-500/20 text-slate-400"}`}>
                      {s.grade}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{s.quantity_bags.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">{s.bag_weight_kg}</td>
                  <td className="px-4 py-3 text-right">PKR {s.price_per_bag.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {(s.quantity_bags * s.price_per_bag).toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-400">{s.warehouse_location ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Rice Stock</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Variety", "variety", "text"],
                ["Quantity (bags)", "quantity_bags", "number"],
                ["Bag Weight (kg)", "bag_weight_kg", "number"],
                ["Price per Bag (PKR)", "price_per_bag", "number"],
                ["Warehouse Location", "warehouse_location", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "variety"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Grade</label>
                <select value={form.grade} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["premium", "standard", "broken"].map((g) => <option key={g} value={g}>{g}</option>)}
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
