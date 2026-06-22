"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface PaddyLot { id: string; lot_number: string; variety: string; }
interface MillingRecord {
  id: string;
  lot_id: string;
  mill_date: string | null;
  paddy_qty_kg: number;
  rice_yield_kg: number;
  bran_qty_kg: number;
  husk_qty_kg: number;
  broken_pct: number;
  moisture_pct: number;
  miller_name: string | null;
}

export default function MillingPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    lot_id: "",
    mill_date: "",
    paddy_qty_kg: "",
    rice_yield_kg: "",
    bran_qty_kg: "",
    husk_qty_kg: "",
    broken_pct: "",
    moisture_pct: "",
    miller_name: "",
  });

  const { data: records = [], isLoading } = useQuery<MillingRecord[]>({
    queryKey: ["milling-records"],
    queryFn: async () => (await api.get("/rice/milling")).data,
  });

  const { data: lots = [] } = useQuery<PaddyLot[]>({
    queryKey: ["paddy-lots"],
    queryFn: async () => (await api.get("/rice/paddy-lots")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/rice/milling", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["milling-records"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      lot_id: form.lot_id,
      mill_date: form.mill_date || null,
      paddy_qty_kg: parseFloat(form.paddy_qty_kg) || 0,
      rice_yield_kg: parseFloat(form.rice_yield_kg) || 0,
      bran_qty_kg: parseFloat(form.bran_qty_kg) || 0,
      husk_qty_kg: parseFloat(form.husk_qty_kg) || 0,
      broken_pct: parseFloat(form.broken_pct) || 0,
      moisture_pct: parseFloat(form.moisture_pct) || 0,
      miller_name: form.miller_name || null,
    });
  };

  const lotMap = Object.fromEntries(lots.map((l) => [l.id, l.lot_number]));

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Milling Records</h1>
          <p className="text-slate-400 text-sm mt-1">Track paddy milling operations and yields</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm"
        >
          <Plus className="w-4 h-4" /> Add Record
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Lot #</th>
              <th className="px-4 py-3 text-left font-medium">Mill Date</th>
              <th className="px-4 py-3 text-right font-medium">Paddy (kg)</th>
              <th className="px-4 py-3 text-right font-medium">Rice Yield (kg)</th>
              <th className="px-4 py-3 text-right font-medium">Bran (kg)</th>
              <th className="px-4 py-3 text-right font-medium">Broken %</th>
              <th className="px-4 py-3 text-right font-medium">Moisture %</th>
              <th className="px-4 py-3 text-left font-medium">Miller</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">No milling records</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{lotMap[r.lot_id] ?? r.lot_id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-slate-400">{r.mill_date ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{r.paddy_qty_kg.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">{r.rice_yield_kg.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">{r.bran_qty_kg}</td>
                  <td className="px-4 py-3 text-right">{r.broken_pct}%</td>
                  <td className="px-4 py-3 text-right">{r.moisture_pct}%</td>
                  <td className="px-4 py-3 text-slate-400">{r.miller_name ?? "—"}</td>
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
              <h2 className="text-lg font-bold">Add Milling Record</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Paddy Lot</label>
                <select
                  value={form.lot_id}
                  onChange={(e) => setForm((f) => ({ ...f, lot_id: e.target.value }))}
                  required
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="">Select lot...</option>
                  {lots.map((l) => (
                    <option key={l.id} value={l.id}>{l.lot_number} — {l.variety}</option>
                  ))}
                </select>
              </div>
              {[
                ["Mill Date", "mill_date", "date"],
                ["Paddy Qty (kg)", "paddy_qty_kg", "number"],
                ["Rice Yield (kg)", "rice_yield_kg", "number"],
                ["Bran Qty (kg)", "bran_qty_kg", "number"],
                ["Husk Qty (kg)", "husk_qty_kg", "number"],
                ["Broken %", "broken_pct", "number"],
                ["Moisture %", "moisture_pct", "number"],
                ["Miller Name", "miller_name", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input
                    type={type}
                    value={(form as any)[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    step="any"
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                  />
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
