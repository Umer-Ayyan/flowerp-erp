"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { FileText, Plus, Search, RefreshCw, Check, Clock, AlertCircle, XCircle } from "lucide-react";

interface Declaration {
  id: string;
  declaration_no: string;
  declaration_type: string;
  status: string;
  shipment_ref?: string;
  importer_name?: string;
  exporter_name?: string;
  country_of_origin?: string;
  country_of_destination?: string;
  port_of_entry?: string;
  goods_description?: string;
  customs_value?: number;
  duty_amount?: number;
  currency?: string;
  submission_date?: string;
  clearance_date?: string;
  created_at: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  draft:        { label: "Draft",        color: "#6b7280", bg: "#6b728015", icon: Clock },
  submitted:    { label: "Submitted",    color: "#3b82f6", bg: "#3b82f615", icon: FileText },
  under_review: { label: "Under Review", color: "#f97316", bg: "#f9731615", icon: AlertCircle },
  approved:     { label: "Approved",     color: "#10b981", bg: "#10b98115", icon: Check },
  rejected:     { label: "Rejected",     color: "#ef4444", bg: "#ef444415", icon: XCircle },
  cleared:      { label: "Cleared",      color: "#a855f7", bg: "#a855f715", icon: Check },
};

const TYPE_COLORS: Record<string, string> = {
  import: "#3b82f6", export: "#10b981", transit: "#f97316", temporary: "#8b5cf6",
};

export default function DeclarationsPage() {
  const [items, setItems]     = useState<Declaration[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [status, setStatus]   = useState("");
  const [type, setType]       = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Declaration | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (status) params.status = status;
      if (type) params.declaration_type = type;
      const { data } = await api.get("/customs/declarations", { params });
      setItems(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load declarations"); }
    finally { setLoading(false); }
  }, [page, search, status, type]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this declaration?")) return;
    await api.delete(`/customs/declarations/${id}`);
    toast.success("Deleted"); fetch();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-emerald-400" /> Customs Declarations
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage import / export customs declarations</p>
        </div>
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
          <Plus className="w-4 h-4" /> New Declaration
        </motion.button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search declaration no, shipment, importer…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <select value={type} onChange={e => { setType(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Types</option>
          <option value="import">Import</option>
          <option value="export">Export</option>
          <option value="transit">Transit</option>
          <option value="temporary">Temporary</option>
        </select>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
            <p className="text-gray-500">No declarations yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Declaration No", "Type", "Importer / Exporter", "Route", "Value", "Duty", "Status", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {items.map(d => {
                  const st = STATUS_CONFIG[d.status] ?? STATUS_CONFIG.draft;
                  const StIcon = st.icon;
                  return (
                    <tr key={d.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-white">{d.declaration_no}</p>
                        {d.shipment_ref && <p className="text-xs text-gray-600">SHP: {d.shipment_ref}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold capitalize"
                          style={{ color: TYPE_COLORS[d.declaration_type] ?? "#6b7280", background: `${TYPE_COLORS[d.declaration_type] ?? "#6b7280"}20` }}>
                          {d.declaration_type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-gray-300">{d.importer_name || d.exporter_name || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400">{d.country_of_origin || "—"} → {d.country_of_destination || "—"}</p>
                        {d.port_of_entry && <p className="text-xs text-gray-600">{d.port_of_entry}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        {d.customs_value ? <p className="text-sm text-white">{d.currency} {d.customs_value.toLocaleString()}</p>
                          : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        {d.duty_amount ? <p className="text-sm text-amber-400">{d.currency} {d.duty_amount.toLocaleString()}</p>
                          : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: st.bg }}>
                          <StIcon className="w-3 h-3" /> {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-2">
                          <button onClick={() => setEditing(d)}
                            className="text-xs text-blue-400 hover:text-blue-300 transition-colors">Edit</button>
                          <button onClick={() => handleDelete(d.id)}
                            className="text-xs text-red-400/60 hover:text-red-400 transition-colors">Del</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {total > 20 && (
        <div className="flex justify-between items-center">
          <p className="text-xs text-gray-600">Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className={PGBTN}>Previous</button>
            <button disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)} className={PGBTN}>Next</button>
          </div>
        </div>
      )}

      {(showNew || editing) && (
        <DeclarationModal
          initial={editing}
          onClose={() => { setShowNew(false); setEditing(null); }}
          onSaved={fetch}
        />
      )}
    </div>
  );
}

function DeclarationModal({ initial, onClose, onSaved }: {
  initial: Declaration | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    declaration_type: initial?.declaration_type ?? "import",
    status: initial?.status ?? "draft",
    declaration_no: initial?.declaration_no ?? "",
    shipment_ref: initial?.shipment_ref ?? "",
    importer_name: initial?.importer_name ?? "",
    exporter_name: initial?.exporter_name ?? "",
    consignee_name: (initial as any)?.consignee_name ?? "",
    country_of_origin: initial?.country_of_origin ?? "",
    country_of_destination: initial?.country_of_destination ?? "",
    port_of_entry: initial?.port_of_entry ?? "",
    goods_description: initial?.goods_description ?? "",
    customs_value: initial?.customs_value?.toString() ?? "",
    duty_amount: initial?.duty_amount?.toString() ?? "",
    currency: initial?.currency ?? "USD",
    notes: "",
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!payload.declaration_no) delete payload.declaration_no;
      if (!payload.shipment_ref) delete payload.shipment_ref;
      if (payload.customs_value) payload.customs_value = parseFloat(form.customs_value);
      else delete payload.customs_value;
      if (payload.duty_amount) payload.duty_amount = parseFloat(form.duty_amount);
      else delete payload.duty_amount;

      if (initial) {
        await api.patch(`/customs/declarations/${initial.id}`, payload);
        toast.success("Declaration updated");
      } else {
        await api.post("/customs/declarations", payload);
        toast.success("Declaration created");
      }
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save");
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl rounded-2xl border border-white/[0.08] p-6 overflow-y-auto max-h-[90vh]"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Declaration" : "New Customs Declaration"}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Type *</label>
              <select value={form.declaration_type} onChange={e => set("declaration_type", e.target.value)} className={SEL_M}>
                <option value="import">Import</option>
                <option value="export">Export</option>
                <option value="transit">Transit</option>
                <option value="temporary">Temporary</option>
              </select>
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)} className={SEL_M}>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="approved">Approved</option>
                <option value="cleared">Cleared</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className={LBL}>Declaration No</label>
              <input value={form.declaration_no} onChange={e => set("declaration_no", e.target.value)} placeholder="Auto-generated" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Shipment Ref</label>
              <input value={form.shipment_ref} onChange={e => set("shipment_ref", e.target.value)} placeholder="SHP-XXXX" className={INP} />
            </div>
            <div>
              <label className={LBL}>Port of Entry</label>
              <input value={form.port_of_entry} onChange={e => set("port_of_entry", e.target.value)} placeholder="PAKHI, PKKAR…" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Importer</label>
              <input value={form.importer_name} onChange={e => set("importer_name", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Exporter</label>
              <input value={form.exporter_name} onChange={e => set("exporter_name", e.target.value)} className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Country of Origin</label>
              <input value={form.country_of_origin} onChange={e => set("country_of_origin", e.target.value)} placeholder="China" className={INP} />
            </div>
            <div>
              <label className={LBL}>Country of Destination</label>
              <input value={form.country_of_destination} onChange={e => set("country_of_destination", e.target.value)} placeholder="Pakistan" className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Goods Description</label>
            <textarea value={form.goods_description} onChange={e => set("goods_description", e.target.value)} rows={2} className={`${INP} resize-none`} placeholder="Description of goods…" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Currency</label>
              <select value={form.currency} onChange={e => set("currency", e.target.value)} className={SEL_M}>
                {["USD","PKR","EUR","AED","GBP"].map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={LBL}>Customs Value</label>
              <input type="number" value={form.customs_value} onChange={e => set("customs_value", e.target.value)} placeholder="0.00" className={INP} />
            </div>
            <div>
              <label className={LBL}>Duty Amount</label>
              <input type="number" value={form.duty_amount} onChange={e => set("duty_amount", e.target.value)} placeholder="0.00" className={INP} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-all">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
              {loading ? "Saving…" : initial ? "Update" : "Create Declaration"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500/60 transition-all";
const SEL = "bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const SEL_M = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";
const PGBTN = "px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors";
