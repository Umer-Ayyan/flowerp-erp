"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface PaddyLot {
  id: string;
  lot_number: string;
  variety: string;
  source_farm: string | null;
  quantity_kg: number;
  purchase_price_per_kg: number;
  purchase_date: string | null;
  status: string;
}

const STATUS_COLORS: Record<string, string> = {
  received: "bg-blue-500/20 text-blue-400",
  milling: "bg-amber-500/20 text-amber-400",
  milled: "bg-emerald-500/20 text-emerald-400",
  sold: "bg-slate-500/20 text-slate-400",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[status] ?? "bg-slate-500/20 text-slate-400"}`}>
      {status}
    </span>
  );
}

export default function PaddyLotsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    lot_number: "",
    variety: "",
    source_farm: "",
    quantity_kg: "",
    purchase_price_per_kg: "",
    purchase_date: "",
    status: "received",
  });

  const { data: lots = [], isLoading } = useQuery<PaddyLot[]>({
    queryKey: ["paddy-lots"],
    queryFn: async () => (await api.get("/rice/paddy-lots")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/rice/paddy-lots", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["paddy-lots"] });
      setOpen(false);
      setForm({ lot_number: "", variety: "", source_farm: "", quantity_kg: "", purchase_price_per_kg: "", purchase_date: "", status: "received" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      quantity_kg: parseFloat(form.quantity_kg) || 0,
      purchase_price_per_kg: parseFloat(form.purchase_price_per_kg) || 0,
      purchase_date: form.purchase_date || null,
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Paddy Lots</h1>
          <p className="text-slate-400 text-sm mt-1">Track incoming paddy lots from farms</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm"
        >
          <Plus className="w-4 h-4" /> Add Lot
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Lot #</th>
              <th className="px-4 py-3 text-left font-medium">Variety</th>
              <th className="px-4 py-3 text-left font-medium">Source Farm</th>
              <th className="px-4 py-3 text-right font-medium">Qty (kg)</th>
              <th className="px-4 py-3 text-right font-medium">Price/kg</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : lots.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">No paddy lots found</td></tr>
            ) : (
              lots.map((lot) => (
                <tr key={lot.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{lot.lot_number}</td>
                  <td className="px-4 py-3">{lot.variety}</td>
                  <td className="px-4 py-3 text-slate-400">{lot.source_farm ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{lot.quantity_kg.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">PKR {lot.purchase_price_per_kg}</td>
                  <td className="px-4 py-3 text-slate-400">{lot.purchase_date ?? "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={lot.status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Paddy Lot</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Lot Number", "lot_number", "text"],
                ["Variety", "variety", "text"],
                ["Source Farm", "source_farm", "text"],
                ["Quantity (kg)", "quantity_kg", "number"],
                ["Price per kg (PKR)", "purchase_price_per_kg", "number"],
                ["Purchase Date", "purchase_date", "date"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input
                    type={type}
                    value={(form as any)[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    required={key === "lot_number" || key === "variety"}
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  {["received", "milling", "milled", "sold"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex-1 border border-slate-600 text-slate-300 rounded-xl py-2 text-sm hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="flex-1 bg-violet-600 hover:bg-violet-500 text-white rounded-xl py-2 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
