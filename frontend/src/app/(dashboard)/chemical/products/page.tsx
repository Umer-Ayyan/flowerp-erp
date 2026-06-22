"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2, AlertTriangle } from "lucide-react";

interface ChemProduct {
  id: string;
  product_code: string;
  name: string;
  category: string;
  unit: string;
  cost_price: number;
  sale_price: number;
  current_stock: number;
  min_stock: number;
  low_stock: boolean;
  hazard_class: string | null;
  storage_temp: string | null;
}

const CAT_COLORS: Record<string, string> = {
  paint: "bg-violet-500/20 text-violet-400",
  thinner: "bg-amber-500/20 text-amber-400",
  additive: "bg-blue-500/20 text-blue-400",
  raw_material: "bg-slate-500/20 text-slate-400",
};

export default function ChemicalProductsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    product_code: "", name: "", category: "paint", unit: "ltr",
    cost_price: "", sale_price: "", current_stock: "", min_stock: "",
    hazard_class: "", storage_temp: "",
  });

  const { data: products = [], isLoading } = useQuery<ChemProduct[]>({
    queryKey: ["chemical-products"],
    queryFn: async () => (await api.get("/chemical/products")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/chemical/products", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chemical-products"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      cost_price: parseFloat(form.cost_price) || 0,
      sale_price: parseFloat(form.sale_price) || 0,
      current_stock: parseFloat(form.current_stock) || 0,
      min_stock: parseFloat(form.min_stock) || 0,
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Chemical Products</h1>
          <p className="text-slate-400 text-sm mt-1">Paints, thinners, additives and raw materials</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Code</th>
              <th className="px-4 py-3 text-left font-medium">Name</th>
              <th className="px-4 py-3 text-left font-medium">Category</th>
              <th className="px-4 py-3 text-right font-medium">Stock</th>
              <th className="px-4 py-3 text-right font-medium">Min Stock</th>
              <th className="px-4 py-3 text-right font-medium">Cost</th>
              <th className="px-4 py-3 text-right font-medium">Sale Price</th>
              <th className="px-4 py-3 text-left font-medium">Hazard</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">No products</td></tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className={`border-t border-slate-700/40 hover:bg-slate-700/20 ${p.low_stock ? "bg-red-500/5" : ""}`}>
                  <td className="px-4 py-3 font-medium text-violet-400">{p.product_code}</td>
                  <td className="px-4 py-3">
                    <span>{p.name}</span>
                    {p.low_stock && <AlertTriangle className="inline w-3 h-3 text-red-400 ml-1" />}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${CAT_COLORS[p.category] ?? "bg-slate-500/20 text-slate-400"}`}>{p.category}</span>
                  </td>
                  <td className={`px-4 py-3 text-right ${p.low_stock ? "text-red-400 font-semibold" : ""}`}>{p.current_stock} {p.unit}</td>
                  <td className="px-4 py-3 text-right text-slate-400">{p.min_stock} {p.unit}</td>
                  <td className="px-4 py-3 text-right">PKR {p.cost_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {p.sale_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-400">{p.hazard_class ?? "—"}</td>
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
              <h2 className="text-lg font-bold">Add Product</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              {[
                ["Product Code", "product_code", "text"],
                ["Name", "name", "text"],
                ["Unit", "unit", "text"],
                ["Cost Price (PKR)", "cost_price", "number"],
                ["Sale Price (PKR)", "sale_price", "number"],
                ["Current Stock", "current_stock", "number"],
                ["Min Stock", "min_stock", "number"],
                ["Hazard Class", "hazard_class", "text"],
                ["Storage Temp", "storage_temp", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "product_code" || key === "name"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Category</label>
                <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["paint", "thinner", "additive", "raw_material"].map((c) => <option key={c} value={c}>{c}</option>)}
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
