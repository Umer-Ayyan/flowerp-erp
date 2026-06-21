"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Plus, X, FileText } from "lucide-react";
import Link from "next/link";

interface Booking { id: string; customer_name: string; customer_phone: string; property_name: string; unit_number: string; total_price: number; down_payment: number; paid_amount: number; remaining_amount: number; status: string; booking_date: string; monthly_installment: number; }

const STATUS_COLOR: Record<string,string> = { booked:"bg-blue-500/20 text-blue-400", active:"bg-green-500/20 text-green-400", completed:"bg-gray-500/20 text-gray-400", cancelled:"bg-red-500/20 text-red-400" };

export default function BookingsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const blank = { customer_name:"", customer_phone:"", customer_cnic:"", unit_id:"", property_name:"", unit_number:"", booking_date: new Date().toISOString().split("T")[0], total_price:0, down_payment:0, installment_plan:"12", monthly_installment:0, notes:"" };
  const [form, setForm] = useState(blank);

  const { data: bookings = [] } = useQuery<Booking[]>({ queryKey: ["re-bookings"], queryFn: () => api.get("/real-estate/bookings").then(r => r.data) });
  const { data: units = [] } = useQuery<any[]>({ queryKey: ["re-units-all"], queryFn: () => api.get("/real-estate/units?status=available").then(r => r.data) });

  const create = useMutation({
    mutationFn: (d: typeof form) => api.post("/real-estate/bookings", { ...d, paid_amount: d.down_payment, remaining_amount: d.total_price - d.down_payment }),
    onSuccess: () => { toast.success("Booking created!"); qc.invalidateQueries({ queryKey: ["re-bookings"] }); setShowModal(false); setForm(blank); },
    onError: () => toast.error("Failed")
  });

  const calcInstallment = (total: number, down: number, months: number) => months > 0 ? Math.round((total - down) / months) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Bookings</h1><p className="text-gray-400 text-sm mt-1">{bookings.length} bookings</p></div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> New Booking</button>
      </div>

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Customer","Property","Unit","Total Price","Down Paid","Paid","Remaining","Installment","Status",""].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{bookings.map(b => (
            <tr key={b.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
              <td className="px-4 py-3"><p className="text-sm font-medium text-white">{b.customer_name}</p><p className="text-xs text-gray-500">{b.customer_phone}</p></td>
              <td className="px-4 py-3 text-sm text-gray-300">{b.property_name}</td>
              <td className="px-4 py-3 text-sm font-bold text-violet-400">{b.unit_number}</td>
              <td className="px-4 py-3 text-sm text-white">PKR {b.total_price?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-green-400">PKR {b.down_payment?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-blue-400">PKR {b.paid_amount?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-orange-400">PKR {b.remaining_amount?.toLocaleString()}</td>
              <td className="px-4 py-3 text-sm text-gray-300">PKR {b.monthly_installment?.toLocaleString()}/mo</td>
              <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[b.status]||""}`}>{b.status}</span></td>
              <td className="px-4 py-3"><Link href={`/real-estate/bookings/${b.id}`} className="text-xs text-violet-400 hover:text-violet-300">Installments</Link></td>
            </tr>
          ))}</tbody>
        </table>
        {bookings.length === 0 && <div className="text-center py-16 text-gray-500"><FileText className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No bookings yet</p></div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-white">New Booking</h2><button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="space-y-4">
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Unit</label>
                <select value={form.unit_id} onChange={e=>{const u=units.find(x=>x.id===e.target.value);setForm(p=>({...p,unit_id:e.target.value,unit_number:u?.unit_number||"",total_price:u?.total_price||0,monthly_installment:calcInstallment(u?.total_price||0,p.down_payment,parseInt(p.installment_plan)||12)}));}} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none">
                  <option value="">Select available unit</option>
                  {units.map(u=><option key={u.id} value={u.id}>{u.unit_number} — PKR {u.total_price?.toLocaleString()}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[["customer_name","Customer Name"],["customer_phone","Phone"],["customer_cnic","CNIC (optional)"],["property_name","Property Name"]].map(([k,l])=>(
                  <div key={k} className={["customer_name","property_name"].includes(k)?"col-span-2":""}>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">{l}</label>
                    <input value={(form as any)[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/>
                  </div>
                ))}
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Total Price (PKR)</label><input type="number" value={form.total_price} onChange={e=>{const v=parseFloat(e.target.value)||0;setForm(p=>({...p,total_price:v,monthly_installment:calcInstallment(v,p.down_payment,parseInt(p.installment_plan)||12)}));}} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Down Payment (PKR)</label><input type="number" value={form.down_payment} onChange={e=>{const v=parseFloat(e.target.value)||0;setForm(p=>({...p,down_payment:v,monthly_installment:calcInstallment(p.total_price,v,parseInt(p.installment_plan)||12)}));}} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Installment Plan (months)</label><input type="number" value={form.installment_plan} onChange={e=>{const v=e.target.value;setForm(p=>({...p,installment_plan:v,monthly_installment:calcInstallment(p.total_price,p.down_payment,parseInt(v)||12)}));}} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
                <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Monthly Installment</label><div className="bg-white/[0.02] border border-white/[0.06] rounded-xl px-3 py-2.5 text-sm text-violet-400 font-bold">PKR {form.monthly_installment.toLocaleString()}</div></div>
              </div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Booking Date</label><input type="date" value={form.booking_date} onChange={e=>setForm(p=>({...p,booking_date:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"/></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Notes</label><textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 resize-none"/></div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => create.mutate(form)} disabled={create.isPending||!form.customer_name} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}>{create.isPending?"Creating…":"Create Booking"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
