"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface BatchProduction {
  id: string;
  batch_number: string;
  product_id: string;
  production_date: string | null;
  quantity_produced: number;
  unit: string;
  raw_materials_cost: number;
  labour_cost: number;
  total_cost: number;
  status: string;
  qc_passed: boolean | null;
  qc_notes: string | null;
}

interface ChemProduct { id: string; product_code: string; name: string; }

const STATUS_COLORS: Record<string, string> = {
  planned: "bg-slate-500/20 text-slate-400",
  in_progress: "bg-amber-500/20 text-amber-400",
  completed: "bg-emerald-500/20 text-emerald-400",
  rejected: "bg-red-500/20 text-red-400",
};

export default function ChemicalProductionPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    batch_number: "", product_id: "", production_date: "",
    quantity_produced: "", unit: "ltr",
    raw_materials_cost: "", labour_cost: "", total_cost: "",
    status: "planned", qc_notes: "",
  });

  const { data: batches = [], isLoading } = useQuery<BatchProduction[]>({
    queryKey: ["chemical-batches"],
    queryFn: async () => (await api.get("/chemical/production")).data,
  });

  const { data: products = [] } = useQuery<ChemProduct[]>({
    queryKey: ["chemical-products"],
    queryFn: async () => (await api.get("/chemical/products")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/chemical/production", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chemical-batches"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      batch_number: form.batch_number,
      product_id: form.product_id,
      production_date: form.production_date || null,
      quantity_produced: parseFloat(form.quantity_produced) || 0,
      unit: form.unit,
      raw_materials_cost: parseFloat(form.raw_materials_cost) || 0,
      labour_cost: parseFloat(form.labour_cost) || 0,
      total_cost: parseFloat(form.total_cost) || 0,
      status: form.status,
      qc_notes: form.qc_notes || null,
    });
  };

  const prodMap = Object.fromEntries(products.map((p) => [p.id, p.name]));

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Batch Production</h1>
          <p className="text-slate-400 text-sm mt-1">Track chemical/paint batch manufacturing</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> New Batch
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Batch #</th>
              <th className="px-4 py-3 text-left font-medium">Product</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-right font-medium">Qty Produced</th>
              <th className="px-4 py-3 text-right font-medium">Total Cost</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">QC</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : batches.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-10 text-slate-500">No batch records</td></tr>
            ) : (
              batches.map((b) => (
                <tr key={b.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{b.batch_number}</td>
                  <td className="px-4 py-3">{prodMap[b.product_id] ?? b.product_id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-slate-400">{b.production_date ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{b.quantity_produced} {b.unit}</td>
                  <td className="px-4 py-3 text-right">PKR {b.total_cost.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[b.status] ?? "bg-slate-500/20 text-slate-400"}`}>
                      {b.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {b.qc_passed === null ? "Pending" : b.qc_passed ? <span className="text-emerald-400">Passed</span> : <span className="text-red-400">Failed</span>}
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
              <h2 className="text-lg font-bold">New Batch</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Product</label>
                <select value={form.product_id} onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))} required
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  <option value="">Select product...</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.product_code} — {p.name}</option>)}
                </select>
              </div>
              {[
                ["Batch Number", "batch_number", "text"],
                ["Production Date", "production_date", "date"],
                ["Qty Produced", "quantity_produced", "number"],
                ["Unit", "unit", "text"],
                ["Raw Materials Cost", "raw_materials_cost", "number"],
                ["Labour Cost", "labour_cost", "number"],
                ["Total Cost", "total_cost", "number"],
                ["QC Notes", "qc_notes", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "batch_number"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["planned", "in_progress", "completed", "rejected"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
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
