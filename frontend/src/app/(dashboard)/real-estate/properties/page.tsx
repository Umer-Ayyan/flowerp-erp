"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Building2, Plus, X } from "lucide-react";

interface Property { id: string; name: string; property_type: string; location: string; city: string; total_units: number; description: string; amenities: string; }

const TYPES = ["Residential","Commercial","Plot","Apartment","Mixed"];

export default function PropertiesPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const blank = { name:"", property_type:"Residential", location:"", city:"Karachi", total_units:0, description:"", amenities:"" };
  const [form, setForm] = useState(blank);

  const { data: properties = [] } = useQuery<Property[]>({ queryKey: ["re-properties"], queryFn: () => api.get("/real-estate/properties").then(r => r.data) });
  const create = useMutation({ mutationFn: (d: typeof form) => api.post("/real-estate/properties", d), onSuccess: () => { toast.success("Property added!"); qc.invalidateQueries({ queryKey: ["re-properties"] }); setShowModal(false); setForm(blank); }, onError: () => toast.error("Failed") });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Properties</h1><p className="text-gray-400 text-sm mt-1">{properties.length} properties</p></div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> Add Property</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map(p => (
          <div key={p.id} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5 hover:border-violet-500/30 transition-all">
            <div className="flex items-start justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center"><Building2 className="w-5 h-5 text-violet-400" /></div>
              <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full">{p.property_type}</span>
            </div>
            <h3 className="font-bold text-white text-base mb-1">{p.name}</h3>
            <p className="text-xs text-gray-500 mb-3">{p.location}, {p.city}</p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">Total Units</span>
              <span className="font-bold text-white">{p.total_units}</span>
            </div>
            {p.amenities && <p className="text-xs text-gray-600 mt-2 truncate">{p.amenities}</p>}
            <a href={`/real-estate/units?property=${p.id}`} className="mt-3 block text-center text-xs text-violet-400 hover:text-violet-300 border border-violet-500/20 rounded-lg py-1.5 hover:bg-violet-500/10 transition-all">View Units</a>
          </div>
        ))}
        {properties.length === 0 && <div className="col-span-3 text-center py-16 text-gray-500"><Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No properties yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">Add Property</h2><button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="space-y-4">
              {[["name","Property Name"],["location","Address / Location"],["city","City"],].map(([k,l]) => (
                <div key={k}><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Type</label><select value={form.property_type} onChange={e=>setForm(p=>({...p,property_type:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">{TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Total Units</label><input type="number" value={form.total_units} onChange={e=>setForm(p=>({...p,total_units:parseInt(e.target.value)||0}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              </div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Amenities</label><input value={form.amenities} onChange={e=>setForm(p=>({...p,amenities:e.target.value}))} placeholder="Parking, Gym, Generator..." className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Description</label><textarea value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))} rows={2} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 resize-none"/></div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => create.mutate(form)} disabled={create.isPending||!form.name} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}>{create.isPending?"Saving…":"Add Property"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
