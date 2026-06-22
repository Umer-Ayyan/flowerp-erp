"use client";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  ArrowLeft, Car, Wrench, Package, Plus, Trash2,
  CheckCircle2, Clock, Loader2, Printer, Save, DollarSign, User
} from "lucide-react";

const STATUSES = ["received","diagnosing","in_progress","waiting_parts","ready","delivered","cancelled"];
const STATUS_COLOR: Record<string, string> = {
  received:       "bg-gray-500/20 text-gray-400",
  diagnosing:     "bg-yellow-500/20 text-yellow-400",
  in_progress:    "bg-blue-500/20 text-blue-400",
  waiting_parts:  "bg-orange-500/20 text-orange-400",
  ready:          "bg-green-500/20 text-green-400",
  delivered:      "bg-emerald-500/20 text-emerald-400",
  cancelled:      "bg-red-500/20 text-red-400",
};

interface JobCardItem { id: string; item_type: string; description: string; part_number: string | null; quantity: number; unit_price: number; total_price: number; }
interface JobCard {
  id: string; job_number: string; vehicle_reg: string | null; vehicle_display: string | null;
  customer_name: string; customer_phone: string; date_in: string; date_out: string | null;
  odometer_in: number | null; odometer_out: number | null; complaint: string; diagnosis: string | null;
  technician_name: string | null; status: string; estimated_cost: number;
  total_parts_cost: number; total_labour_cost: number; discount: number; total_amount: number;
  is_paid: boolean; notes: string | null; items: JobCardItem[];
}

export default function JobCardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [newItem, setNewItem] = useState({ item_type: "part", description: "", part_number: "", quantity: 1, unit_price: 0 });
  const [addingItem, setAddingItem] = useState(false);
  const [editStatus, setEditStatus] = useState("");
  const [editDiagnosis, setEditDiagnosis] = useState("");
  const [editTechnician, setEditTechnician] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDiscount, setEditDiscount] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: jc, isLoading } = useQuery<JobCard>({
    queryKey: ["job-card", id],
    queryFn: () => api.get(`/automotive/job-cards/${id}`).then(r => r.data),
  });

  // Sync edit state when data loads
  useEffect(() => {
    if (jc) {
      setEditStatus(jc.status);
      setEditDiagnosis(jc.diagnosis || "");
      setEditTechnician(jc.technician_name || "");
      setEditNotes(jc.notes || "");
      setEditDiscount(jc.discount || 0);
    }
  }, [jc?.id]);

  const addItemMut = useMutation({
    mutationFn: (item: typeof newItem) => api.post(`/automotive/job-cards/${id}/items`, item),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job-card", id] });
      setNewItem({ item_type: "part", description: "", part_number: "", quantity: 1, unit_price: 0 });
      setAddingItem(false);
      toast.success("Item added");
    },
    onError: () => toast.error("Failed to add item"),
  });

  const deleteItemMut = useMutation({
    mutationFn: (itemId: string) => api.delete(`/automotive/job-cards/${id}/items/${itemId}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["job-card", id] }); toast.success("Item removed"); },
  });

  const markPaidMut = useMutation({
    mutationFn: () => api.put(`/automotive/job-cards/${id}`, { is_paid: true }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["job-card", id] }); toast.success("Marked as paid"); },
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/automotive/job-cards/${id}`, {
        status: editStatus,
        diagnosis: editDiagnosis,
        technician_name: editTechnician,
        notes: editNotes,
        discount: editDiscount,
      });
      qc.invalidateQueries({ queryKey: ["job-card", id] });
      setDirty(false);
      toast.success("Job card updated");
    } catch { toast.error("Save failed"); }
    finally { setSaving(false); }
  };

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-violet-500 animate-spin" /></div>;
  if (!jc) return <div className="text-center py-20 text-gray-500">Job card not found</div>;

  const parts = jc.items.filter(i => i.item_type === "part");
  const labour = jc.items.filter(i => i.item_type === "labour");

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/automotive/job-cards")}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-gray-400">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <p className="text-xs font-mono text-violet-400 font-bold">{jc.job_number}</p>
            <h1 className="text-xl font-bold text-white">{jc.customer_name}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-gray-400 text-sm hover:text-white">
            <Printer className="w-4 h-4" /> Print
          </button>
          {!jc.is_paid && (
            <button onClick={() => markPaidMut.mutate()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600/20 border border-green-500/30 text-green-400 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Mark Paid
            </button>
          )}
          {dirty && (
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          )}
        </div>
      </div>

      {/* Top grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Vehicle */}
        <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Car className="w-4 h-4 text-violet-400" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vehicle</p>
          </div>
          <p className="font-bold text-white text-lg">{jc.vehicle_reg || "—"}</p>
          <p className="text-gray-400 text-sm">{jc.vehicle_display || "—"}</p>
          {jc.odometer_in && <p className="text-xs text-gray-500 mt-2">ODO in: {jc.odometer_in.toLocaleString()} km</p>}
          {jc.odometer_out && <p className="text-xs text-gray-500">ODO out: {jc.odometer_out.toLocaleString()} km</p>}
        </div>

        {/* Customer */}
        <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <User className="w-4 h-4 text-violet-400" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</p>
          </div>
          <p className="font-bold text-white">{jc.customer_name}</p>
          <p className="text-gray-400 text-sm">{jc.customer_phone}</p>
          <p className="text-xs text-gray-500 mt-2">Date in: {jc.date_in ? new Date(jc.date_in).toLocaleDateString() : "—"}</p>
          {jc.date_out && <p className="text-xs text-gray-500">Date out: {new Date(jc.date_out).toLocaleDateString()}</p>}
        </div>

        {/* Financials */}
        <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <DollarSign className="w-4 h-4 text-violet-400" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Financials</p>
          </div>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-400"><span>Parts</span><span>PKR {jc.total_parts_cost.toLocaleString()}</span></div>
            <div className="flex justify-between text-gray-400"><span>Labour</span><span>PKR {jc.total_labour_cost.toLocaleString()}</span></div>
            {jc.discount > 0 && <div className="flex justify-between text-red-400"><span>Discount</span><span>- PKR {jc.discount.toLocaleString()}</span></div>}
            <div className="flex justify-between font-bold text-white border-t border-white/[0.06] pt-1.5"><span>Total</span><span>PKR {jc.total_amount.toLocaleString()}</span></div>
          </div>
          <span className={`mt-3 inline-flex text-xs font-semibold px-2.5 py-1 rounded-full ${jc.is_paid ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
            {jc.is_paid ? "✓ Paid" : "Unpaid"}
          </span>
        </div>
      </div>

      {/* Status + Details */}
      <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Job Details</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Status</label>
            <select value={editStatus}
              onChange={e => { setEditStatus(e.target.value); setDirty(true); }}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60">
              {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Technician</label>
            <input value={editTechnician} onChange={e => { setEditTechnician(e.target.value); setDirty(true); }}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Complaint</label>
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl px-3 py-2.5 text-sm text-gray-300">{jc.complaint || "—"}</div>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Diagnosis</label>
            <textarea value={editDiagnosis} onChange={e => { setEditDiagnosis(e.target.value); setDirty(true); }} rows={2}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 resize-none" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Discount (PKR)</label>
            <input type="number" value={editDiscount} onChange={e => { setEditDiscount(parseFloat(e.target.value)||0); setDirty(true); }}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Notes</label>
            <textarea value={editNotes} onChange={e => { setEditNotes(e.target.value); setDirty(true); }} rows={2}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 resize-none" />
          </div>
        </div>
        {dirty && (
          <button onClick={handleSave} disabled={saving}
            className="mt-4 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
            style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Changes
          </button>
        )}
      </div>

      {/* Items — Parts */}
      <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-violet-400" />
            <p className="text-sm font-semibold text-white">Parts Used</p>
          </div>
          <button onClick={() => { setAddingItem(true); setNewItem(p => ({ ...p, item_type: "part" })); }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-400 hover:bg-violet-500/20">
            <Plus className="w-3.5 h-3.5" /> Add Part
          </button>
        </div>
        {parts.length === 0 ? (
          <p className="text-sm text-gray-600 text-center py-4">No parts added yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-gray-500 border-b border-white/[0.06]">
              <th className="text-left pb-2">Description</th><th className="text-left pb-2">Part #</th>
              <th className="text-right pb-2">Qty</th><th className="text-right pb-2">Unit Price</th>
              <th className="text-right pb-2">Total</th><th className="pb-2"></th>
            </tr></thead>
            <tbody>{parts.map(i => (
              <tr key={i.id} className="border-b border-white/[0.03]">
                <td className="py-2 text-gray-300">{i.description}</td>
                <td className="py-2 text-gray-500 font-mono text-xs">{i.part_number || "—"}</td>
                <td className="py-2 text-right text-gray-300">{i.quantity}</td>
                <td className="py-2 text-right text-gray-300">PKR {i.unit_price.toLocaleString()}</td>
                <td className="py-2 text-right font-semibold text-white">PKR {i.total_price.toLocaleString()}</td>
                <td className="py-2 text-right">
                  <button onClick={() => deleteItemMut.mutate(i.id)} className="text-red-400 hover:text-red-300 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      {/* Items — Labour */}
      <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-violet-400" />
            <p className="text-sm font-semibold text-white">Labour Charges</p>
          </div>
          <button onClick={() => { setAddingItem(true); setNewItem(p => ({ ...p, item_type: "labour" })); }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-400 hover:bg-violet-500/20">
            <Plus className="w-3.5 h-3.5" /> Add Labour
          </button>
        </div>
        {labour.length === 0 ? (
          <p className="text-sm text-gray-600 text-center py-4">No labour charges added yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-gray-500 border-b border-white/[0.06]">
              <th className="text-left pb-2">Description</th><th className="text-right pb-2">Hrs</th>
              <th className="text-right pb-2">Rate</th><th className="text-right pb-2">Total</th><th className="pb-2"></th>
            </tr></thead>
            <tbody>{labour.map(i => (
              <tr key={i.id} className="border-b border-white/[0.03]">
                <td className="py-2 text-gray-300">{i.description}</td>
                <td className="py-2 text-right text-gray-300">{i.quantity}</td>
                <td className="py-2 text-right text-gray-300">PKR {i.unit_price.toLocaleString()}</td>
                <td className="py-2 text-right font-semibold text-white">PKR {i.total_price.toLocaleString()}</td>
                <td className="py-2 text-right">
                  <button onClick={() => deleteItemMut.mutate(i.id)} className="text-red-400 hover:text-red-300 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      {/* Add item modal */}
      {addingItem && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-white mb-4">
              Add {newItem.item_type === "part" ? "Part" : "Labour Charge"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Type</label>
                <select value={newItem.item_type} onChange={e => setNewItem(p => ({ ...p, item_type: e.target.value }))}
                  className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60">
                  <option value="part">Part / Material</option>
                  <option value="labour">Labour</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Description</label>
                <input value={newItem.description} onChange={e => setNewItem(p => ({ ...p, description: e.target.value }))}
                  className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
              </div>
              {newItem.item_type === "part" && (
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Part Number</label>
                  <input value={newItem.part_number} onChange={e => setNewItem(p => ({ ...p, part_number: e.target.value }))}
                    className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">{newItem.item_type === "labour" ? "Hours" : "Qty"}</label>
                  <input type="number" min={0.1} step={0.5} value={newItem.quantity}
                    onChange={e => setNewItem(p => ({ ...p, quantity: parseFloat(e.target.value) || 1 }))}
                    className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Unit Price (PKR)</label>
                  <input type="number" min={0} value={newItem.unit_price}
                    onChange={e => setNewItem(p => ({ ...p, unit_price: parseFloat(e.target.value) || 0 }))}
                    className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
                </div>
              </div>
              <div className="bg-white/[0.03] rounded-xl px-4 py-2.5 text-sm flex justify-between">
                <span className="text-gray-400">Total</span>
                <span className="font-bold text-white">PKR {((newItem.quantity || 0) * (newItem.unit_price || 0)).toLocaleString()}</span>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setAddingItem(false)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={() => addItemMut.mutate(newItem)} disabled={addItemMut.isPending || !newItem.description}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
                {addItemMut.isPending ? "Adding…" : "Add"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
