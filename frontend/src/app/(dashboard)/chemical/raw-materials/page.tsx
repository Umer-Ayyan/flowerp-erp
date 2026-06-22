"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2, AlertTriangle } from "lucide-react";

interface RawMaterial {
  id: string;
  material_name: string;
  supplier: string | null;
  quantity: number;
  unit: string;
  cost_per_unit: number;
  reorder_level: number;
  low_stock: boolean;
}

export default function RawMaterialsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    material_name: "", supplier: "", quantity: "", unit: "kg", cost_per_unit: "", reorder_level: "",
  });

  const { data: materials = [], isLoading } = useQuery<RawMaterial[]>({
    queryKey: ["chemical-raw-materials"],
    queryFn: async () => (await api.get("/chemical/raw-materials")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/chemical/raw-materials", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chemical-raw-materials"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      material_name: form.material_name,
      supplier: form.supplier || null,
      quantity: parseFloat(form.quantity) || 0,
      unit: form.unit,
      cost_per_unit: parseFloat(form.cost_per_unit) || 0,
      reorder_level: parseFloat(form.reorder_level) || 0,
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Raw Material Inventory</h1>
          <p className="text-slate-400 text-sm mt-1">Track ingredients and raw materials for production</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> Add Material
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Material</th>
              <th className="px-4 py-3 text-left font-medium">Supplier</th>
              <th className="px-4 py-3 text-right font-medium">Qty</th>
              <th className="px-4 py-3 text-right font-medium">Reorder Level</th>
              <th className="px-4 py-3 text-right font-medium">Cost / Unit</th>
              <th className="px-4 py-3 text-right font-medium">Stock Value</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : materials.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-slate-500">No raw materials</td></tr>
            ) : (
              materials.map((m) => (
                <tr key={m.id} className={`border-t border-slate-700/40 hover:bg-slate-700/20 ${m.low_stock ? "bg-red-500/5" : ""}`}>
                  <td className="px-4 py-3 font-medium">
                    {m.material_name}
                    {m.low_stock && <AlertTriangle className="inline w-3 h-3 text-red-400 ml-1" />}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{m.supplier ?? "—"}</td>
                  <td className={`px-4 py-3 text-right ${m.low_stock ? "text-red-400 font-semibold" : ""}`}>{m.quantity} {m.unit}</td>
                  <td className="px-4 py-3 text-right text-slate-400">{m.reorder_level} {m.unit}</td>
                  <td className="px-4 py-3 text-right">PKR {m.cost_per_unit.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {(m.quantity * m.cost_per_unit).toLocaleString()}</td>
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
              <h2 className="text-lg font-bold">Add Raw Material</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Material Name", "material_name", "text"],
                ["Supplier", "supplier", "text"],
                ["Quantity", "quantity", "number"],
                ["Unit", "unit", "text"],
                ["Cost per Unit (PKR)", "cost_per_unit", "number"],
                ["Reorder Level", "reorder_level", "number"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "material_name"} />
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
