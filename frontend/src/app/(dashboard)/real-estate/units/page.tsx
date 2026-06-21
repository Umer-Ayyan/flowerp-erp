"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Plus, X, Home } from "lucide-react";

interface Unit { id: string; property_id: string; unit_number: string; unit_type: string; size_sqft: number; size_marla: number; floor: number; total_price: number; status: string; }
interface Property { id: string; name: string; }

const STATUS_COLOR: Record<string,string> = { available:"bg-green-500/20 text-green-400", booked:"bg-blue-500/20 text-blue-400", sold:"bg-red-500/20 text-red-400", rented:"bg-orange-500/20 text-orange-400" };
const TYPES = ["Apartment","Plot","Shop","Office","Villa"];

export default function UnitsPage() {
  const qc = useQueryClient();
  const [propertyFilter, setPropertyFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const blank = { property_id:"", unit_number:"", unit_type:"Apartment", size_sqft:0, size_marla:0, floor:0, total_price:0, status:"available" };
  const [form, setForm] = useState(blank);

  const { data: properties = [] } = useQuery<Property[]>({ queryKey: ["re-properties"], queryFn: () => api.get("/real-estate/properties").then(r => r.data) });
  const { data: units = [] } = useQuery<Unit[]>({ queryKey: ["re-units", propertyFilter], queryFn: () => api.get(`/real-estate/units${propertyFilter?`?property_id=${propertyFilter}`:""}`).then(r => r.data) });

  const create = useMutation({ mutationFn: (d: typeof form) => api.post("/real-estate/units", d), onSuccess: () => { toast.success("Unit added!"); qc.invalidateQueries({ queryKey: ["re-units"] }); setShowModal(false); setForm(blank); }, onError: () => toast.error("Failed") });

  const propName = (id: string) => properties.find(p => p.id === id)?.name || "—";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Units</h1><p className="text-gray-400 text-sm mt-1">{units.length} units</p></div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> Add Unit</button>
      </div>

      <select value={propertyFilter} onChange={e=>setPropertyFilter(e.target.value)} className="bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none w-64">
        <option value="">All Properties</option>
        {properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Unit #","Property","Type","Size (sqft)","Marla","Floor","Price","Status"].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{units.map(u => (
            <tr key={u.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
              <td className="px-4 py-3 text-sm font-bold text-violet-400">{u.unit_number}</td>
              <td className="px-4 py-3 text-sm text-white">{propName(u.property_id)}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{u.unit_type}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{u.size_sqft||"—"}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{u.size_marla||"—"}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{u.floor!=null?u.floor:"—"}</td>
              <td className="px-4 py-3 text-sm font-semibold text-white">PKR {u.total_price?.toLocaleString()}</td>
              <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[u.status]||""}`}>{u.status}</span></td>
            </tr>
          ))}</tbody>
        </table>
        {units.length === 0 && <div className="text-center py-16 text-gray-500"><Home className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No units yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">Add Unit</h2><button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2"><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Property</label><select value={form.property_id} onChange={e=>setForm(p=>({...p,property_id:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none"><option value="">Select property</option>{properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Unit Number</label><input value={form.unit_number} onChange={e=>setForm(p=>({...p,unit_number:e.target.value}))} placeholder="A-101" className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Type</label><select value={form.unit_type} onChange={e=>setForm(p=>({...p,unit_type:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">{TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
              {[["size_sqft","Size (sqft)","number"],["size_marla","Size (Marla)","number"],["floor","Floor","number"],["total_price","Total Price (PKR)","number"]].map(([k,l,t])=>(
                <div key={k}><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label><input type={t} value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:parseFloat(e.target.value)||0}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              ))}
              <div className="col-span-2"><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Status</label><select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">{["available","booked","sold","rented"].map(s=><option key={s}>{s}</option>)}</select></div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => create.mutate(form)} disabled={create.isPending||!form.unit_number||!form.property_id} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}>{create.isPending?"Saving…":"Add Unit"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
