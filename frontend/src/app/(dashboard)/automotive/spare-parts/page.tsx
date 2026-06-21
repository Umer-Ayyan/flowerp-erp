"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Package, Plus, X, AlertTriangle } from "lucide-react";

interface SparePart { id: string; part_number: string; name: string; category: string; compatible_models: string; quantity: number; min_stock: number; cost_price: number; sale_price: number; supplier: string; location: string; }

const CATEGORIES = ["Engine","Brakes","Electrical","Body","Suspension","Transmission","Cooling","Exhaust","Steering","Other"];

export default function SparePartsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SparePart | null>(null);
  const [form, setForm] = useState({ part_number: "", name: "", category: "Engine", compatible_models: "", quantity: 0, min_stock: 2, cost_price: 0, sale_price: 0, supplier: "", location: "" });

  const { data: parts = [] } = useQuery<SparePart[]>({ queryKey: ["spare-parts"], queryFn: () => api.get("/automotive/spare-parts").then(r => r.data) });

  const save = useMutation({
    mutationFn: (d: typeof form) => editing ? api.put(`/automotive/spare-parts/${editing.id}`, d) : api.post("/automotive/spare-parts", d),
    onSuccess: () => { toast.success(editing ? "Updated!" : "Part added!"); qc.invalidateQueries({ queryKey: ["spare-parts"] }); setShowModal(false); setEditing(null); },
    onError: () => toast.error("Failed")
  });

  const openEdit = (p: SparePart) => { setEditing(p); setForm({ part_number: p.part_number, name: p.name, category: p.category, compatible_models: p.compatible_models, quantity: p.quantity, min_stock: p.min_stock, cost_price: p.cost_price, sale_price: p.sale_price, supplier: p.supplier, location: p.location }); setShowModal(true); };
  const lowStock = parts.filter(p => p.quantity <= p.min_stock);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Spare Parts</h1><p className="text-gray-400 text-sm mt-1">{parts.length} parts · {lowStock.length} low stock</p></div>
        <button onClick={() => { setEditing(null); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> Add Part</button>
      </div>

      {lowStock.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <p className="text-sm text-red-300">{lowStock.length} parts below minimum stock: {lowStock.map(p => p.name).join(", ")}</p>
        </div>
      )}

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Part #","Name","Category","Compatible","Qty","Min","Cost","Sale Price","Location",""].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{parts.map(p => (
            <tr key={p.id} className={`border-b border-white/[0.04] hover:bg-white/[0.02] ${p.quantity <= p.min_stock ? "bg-red-500/5" : ""}`}>
              <td className="px-4 py-3 text-xs font-mono text-violet-400">{p.part_number}</td>
              <td className="px-4 py-3 text-sm text-white font-medium">{p.name}</td>
              <td className="px-4 py-3"><span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full">{p.category}</span></td>
              <td className="px-4 py-3 text-xs text-gray-400">{p.compatible_models}</td>
              <td className={`px-4 py-3 text-sm font-bold ${p.quantity <= p.min_stock ? "text-red-400" : "text-white"}`}>{p.quantity}</td>
              <td className="px-4 py-3 text-sm text-gray-400">{p.min_stock}</td>
              <td className="px-4 py-3 text-sm text-gray-300">PKR {p.cost_price?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-green-400">PKR {p.sale_price?.toLocaleString()}</td>
              <td className="px-4 py-3 text-xs text-gray-500">{p.location}</td>
              <td className="px-4 py-3"><button onClick={() => openEdit(p)} className="text-xs text-violet-400 hover:text-violet-300">Edit</button></td>
            </tr>
          ))}</tbody>
        </table>
        {parts.length === 0 && <div className="text-center py-16 text-gray-500"><Package className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No spare parts yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">{editing ? "Edit Part" : "Add Spare Part"}</h2><button onClick={() => { setShowModal(false); setEditing(null); }}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="grid grid-cols-2 gap-4">
              {[["part_number","Part Number"],["name","Part Name"],["compatible_models","Compatible Models"],["supplier","Supplier"],["location","Location (Shelf/Rack)"]].map(([k,l]) => (
                <div key={k} className={["compatible_models","supplier"].includes(k) ? "col-span-2" : ""}>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label>
                  <input value={(form as any)[k]} onChange={e => setForm(p=>({...p,[k]:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
              ))}
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Category</label>
                <select value={form.category} onChange={e=>setForm(p=>({...p,category:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">
                  {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {[["quantity","Quantity","number"],["min_stock","Min Stock","number"],["cost_price","Cost Price","number"],["sale_price","Sale Price","number"]].map(([k,l,t]) => (
                <div key={k}><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label>
                  <input type={t} value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:parseFloat(e.target.value)||0}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => { setShowModal(false); setEditing(null); }} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => save.mutate(form)} disabled={save.isPending} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>{save.isPending ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
