"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Plus, X, AlertTriangle } from "lucide-react";

interface SteelProduct { id: string; name: string; category: string; grade: string; size: string; unit: string; weight_per_unit: number; quantity: number; min_stock: number; cost_price: number; sale_price: number; supplier: string; location: string; }

const CATEGORIES = ["Bar","Sheet","Pipe","Angle","Channel","Beam","Rod","Wire","Other"];
const UNITS = ["kg","ton","piece","foot","meter"];

export default function SteelProductsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SteelProduct | null>(null);
  const blank = { name:"", category:"Bar", grade:"", size:"", unit:"kg", weight_per_unit:0, quantity:0, min_stock:0, cost_price:0, sale_price:0, supplier:"", location:"" };
  const [form, setForm] = useState(blank);

  const { data: products = [] } = useQuery<SteelProduct[]>({ queryKey: ["steel-products"], queryFn: () => api.get("/steel/products").then(r => r.data) });

  const save = useMutation({
    mutationFn: (d: typeof form) => editing ? api.put(`/steel/products/${editing.id}`, d) : api.post("/steel/products", d),
    onSuccess: () => { toast.success("Saved!"); qc.invalidateQueries({ queryKey: ["steel-products"] }); setShowModal(false); setEditing(null); setForm(blank); },
    onError: () => toast.error("Failed")
  });

  const openEdit = (p: SteelProduct) => { setEditing(p); setForm({ name:p.name, category:p.category, grade:p.grade, size:p.size, unit:p.unit, weight_per_unit:p.weight_per_unit, quantity:p.quantity, min_stock:p.min_stock, cost_price:p.cost_price, sale_price:p.sale_price, supplier:p.supplier, location:p.location }); setShowModal(true); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Steel Products</h1><p className="text-gray-400 text-sm mt-1">{products.length} products in catalog</p></div>
        <button onClick={() => { setEditing(null); setForm(blank); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> Add Product</button>
      </div>

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Name","Category","Grade","Size","Unit","Qty","Min","Wt/Unit (kg)","Cost","Sale Price",""].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{products.map(p => (
            <tr key={p.id} className={`border-b border-white/[0.04] hover:bg-white/[0.02] ${p.quantity<=p.min_stock?"bg-red-500/5":""}`}>
              <td className="px-4 py-3 text-sm font-medium text-white">{p.name}</td>
              <td className="px-4 py-3"><span className="text-xs bg-gray-500/20 text-gray-300 px-2 py-0.5 rounded-full">{p.category}</span></td>
              <td className="px-4 py-3 text-sm text-violet-400 font-mono">{p.grade}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{p.size}</td>
              <td className="px-4 py-3 text-xs text-gray-400">{p.unit}</td>
              <td className={`px-4 py-3 text-sm font-bold ${p.quantity<=p.min_stock?"text-red-400":"text-white"}`}>{p.quantity?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-gray-500">{p.min_stock}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{p.weight_per_unit||"—"}</td>
              <td className="px-4 py-3 text-sm text-gray-300">PKR {p.cost_price?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-green-400">PKR {p.sale_price?.toLocaleString()}</td>
              <td className="px-4 py-3"><button onClick={() => openEdit(p)} className="text-xs text-violet-400 hover:text-violet-300">Edit</button></td>
            </tr>
          ))}</tbody>
        </table>
        {products.length === 0 && <div className="text-center py-16 text-gray-500"><AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-30" /><p>No products yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">{editing?"Edit Product":"Add Product"}</h2><button onClick={()=>{setShowModal(false);setEditing(null);}}><X className="w-5 h-5 text-gray-400"/></button></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2"><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Product Name</label><input value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" /></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Category</label><select value={form.category} onChange={e=>setForm(p=>({...p,category:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Unit</label><select value={form.unit} onChange={e=>setForm(p=>({...p,unit:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">{UNITS.map(u=><option key={u}>{u}</option>)}</select></div>
              {[["grade","Grade (MS/SS-40/GI)"],["size","Size (3/4\", 1.5mm x 4ft)"],["supplier","Supplier"],["location","Location"]].map(([k,l])=>(
                <div key={k} className="col-span-2"><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              ))}
              {[["quantity","Quantity"],["min_stock","Min Stock"],["weight_per_unit","Weight/Unit (kg)"],["cost_price","Cost Price"],["sale_price","Sale Price"]].map(([k,l])=>(
                <div key={k}><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label><input type="number" value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:parseFloat(e.target.value)||0}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              ))}
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={()=>{setShowModal(false);setEditing(null);}} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={()=>save.mutate(form)} disabled={save.isPending||!form.name} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}>{save.isPending?"Saving…":"Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
