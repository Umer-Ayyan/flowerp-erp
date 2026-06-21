"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Car, Plus, X } from "lucide-react";

interface Vehicle { id: string; registration_no: string; make: string; model: string; year: number; color: string; customer_name: string; customer_phone: string; engine_no: string; chassis_no: string; notes: string; }

export default function VehiclesPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ registration_no: "", make: "", model: "", year: new Date().getFullYear(), color: "", customer_name: "", customer_phone: "", engine_no: "", chassis_no: "", notes: "" });

  const { data: vehicles = [] } = useQuery<Vehicle[]>({ queryKey: ["auto-vehicles"], queryFn: () => api.get("/automotive/vehicles").then(r => r.data) });

  const create = useMutation({ mutationFn: (d: typeof form) => api.post("/automotive/vehicles", d), onSuccess: () => { toast.success("Vehicle added!"); qc.invalidateQueries({ queryKey: ["auto-vehicles"] }); setShowModal(false); setForm({ registration_no: "", make: "", model: "", year: new Date().getFullYear(), color: "", customer_name: "", customer_phone: "", engine_no: "", chassis_no: "", notes: "" }); }, onError: () => toast.error("Failed to add vehicle") });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Vehicle Registry</h1><p className="text-gray-400 text-sm mt-1">All customer vehicles</p></div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> Add Vehicle</button>
      </div>

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Reg No","Make","Model","Year","Color","Customer","Phone","Actions"].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>)}</tr></thead>
          <tbody>{vehicles.map(v => (
            <tr key={v.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
              <td className="px-4 py-3 text-sm font-mono font-bold text-violet-400">{v.registration_no}</td>
              <td className="px-4 py-3 text-sm text-white">{v.make}</td>
              <td className="px-4 py-3 text-sm text-white">{v.model}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{v.year}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{v.color}</td>
              <td className="px-4 py-3 text-sm text-white">{v.customer_name}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{v.customer_phone}</td>
              <td className="px-4 py-3"><a href={`/automotive/job-cards?vehicle=${v.registration_no}`} className="text-xs text-violet-400 hover:text-violet-300">View Jobs</a></td>
            </tr>
          ))}</tbody>
        </table>
        {vehicles.length === 0 && <div className="text-center py-16 text-gray-500"><Car className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No vehicles yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">Add Vehicle</h2><button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="grid grid-cols-2 gap-4">
              {[["registration_no","Reg No / License Plate"],["make","Make (Toyota/Honda)"],["model","Model"],["year","Year"],["color","Color"],["customer_name","Customer Name"],["customer_phone","Customer Phone"],["engine_no","Engine No"],["chassis_no","Chassis No"]].map(([k,l]) => (
                <div key={k} className={k === "registration_no" ? "col-span-2" : ""}>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label>
                  <input value={(form as any)[k]} onChange={e => setForm(p => ({ ...p, [k]: k === "year" ? parseInt(e.target.value)||2024 : e.target.value }))} type={k==="year"?"number":"text"} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
              ))}
              <div className="col-span-2"><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Notes</label><textarea value={form.notes} onChange={e => setForm(p=>({...p,notes:e.target.value}))} rows={2} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 resize-none" /></div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => create.mutate(form)} disabled={create.isPending || !form.registration_no} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>{create.isPending ? "Saving…" : "Add Vehicle"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
