"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface CommodityPrice {
  id: string;
  commodity: string;
  unit: string;
  buy_price: number;
  sell_price: number;
  market: string | null;
  date: string | null;
  notes: string | null;
}

export default function CommodityPricesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    commodity: "", unit: "MT", buy_price: "", sell_price: "", market: "", date: "", notes: "",
  });

  const { data: prices = [], isLoading } = useQuery<CommodityPrice[]>({
    queryKey: ["trading-prices"],
    queryFn: async () => (await api.get("/trading/prices")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/trading/prices", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trading-prices"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      commodity: form.commodity,
      unit: form.unit,
      buy_price: parseFloat(form.buy_price) || 0,
      sell_price: parseFloat(form.sell_price) || 0,
      market: form.market || null,
      date: form.date || null,
      notes: form.notes || null,
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Commodity Prices</h1>
          <p className="text-slate-400 text-sm mt-1">Track market prices for commodities over time</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> Add Price
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Commodity</th>
              <th className="px-4 py-3 text-left font-medium">Unit</th>
              <th className="px-4 py-3 text-right font-medium">Buy Price</th>
              <th className="px-4 py-3 text-right font-medium">Sell Price</th>
              <th className="px-4 py-3 text-right font-medium">Spread</th>
              <th className="px-4 py-3 text-left font-medium">Market</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : prices.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">No prices recorded</td></tr>
            ) : (
              prices.map((p) => (
                <tr key={p.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium">{p.commodity}</td>
                  <td className="px-4 py-3 text-slate-400">{p.unit}</td>
                  <td className="px-4 py-3 text-right">PKR {p.buy_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {p.sell_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-violet-400">PKR {(p.sell_price - p.buy_price).toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-400">{p.market ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.date ?? "—"}</td>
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
              <h2 className="text-lg font-bold">Add Commodity Price</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Commodity", "commodity", "text"],
                ["Unit", "unit", "text"],
                ["Buy Price (PKR)", "buy_price", "number"],
                ["Sell Price (PKR)", "sell_price", "number"],
                ["Market", "market", "text"],
                ["Date", "date", "date"],
                ["Notes", "notes", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "commodity"} />
                </div>
              ))}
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
