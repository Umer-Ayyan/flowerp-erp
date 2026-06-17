"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Container, Plus, Search, RefreshCw, X, AlertTriangle, Calendar } from "lucide-react";

interface Ctn {
  id: string;
  container_no: string;
  seal_no?: string;
  container_type: string;
  status: string;
  job_ref?: string;
  shipping_line?: string;
  vessel?: string;
  voyage?: string;
  port_of_loading?: string;
  port_of_discharge?: string;
  gate_in_date?: string;
  loading_date?: string;
  eta?: string;
  discharge_date?: string;
  gate_out_date?: string;
  free_days?: number;
  demurrage_per_day?: number;
  weight_kg?: number;
  volume_cbm?: number;
  commodity?: string;
  notes?: string;
  created_at: string;
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  empty:       { label: "Empty",       color: "#6b7280" },
  loaded:      { label: "Loaded",      color: "#3b82f6" },
  in_transit:  { label: "In Transit",  color: "#f97316" },
  at_port:     { label: "At Port",     color: "#eab308" },
  discharged:  { label: "Discharged",  color: "#a855f7" },
  delivered:   { label: "Delivered",   color: "#10b981" },
  returned:    { label: "Returned",    color: "#6b7280" },
};

const CONTAINER_TYPES = ["20GP","20HC","40GP","40HC","20RF","40RF","20OT","40OT","20FR","40FR","45HC"];

function demurrageDays(ctn: Ctn): number {
  if (!ctn.discharge_date || ctn.gate_out_date) return 0;
  const free = ctn.free_days ?? 5;
  const dischDate = new Date(ctn.discharge_date);
  const today = new Date();
  const daysOut = Math.floor((today.getTime() - dischDate.getTime()) / 86400000);
  return Math.max(0, daysOut - free);
}

export default function ContainersPage() {
  const [ctns, setCtns]       = useState<Ctn[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [form, setForm]       = useState<Record<string, string>>({
    container_no: "", seal_no: "", container_type: "20GP", status: "empty",
    job_ref: "", shipping_line: "", vessel: "", voyage: "",
    port_of_loading: "", port_of_discharge: "", free_days: "5",
    demurrage_per_day: "", weight_kg: "", volume_cbm: "", commodity: "", notes: ""
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (statusF) params.status = statusF;
      const { data } = await api.get("/containers", { params });
      setCtns(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load containers"); }
    finally { setLoading(false); }
  }, [page, search, statusF]);

  useEffect(() => { load(); }, [load]);

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const create = async () => {
    if (!form.container_no.trim()) { toast.error("Container No is required"); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(form).forEach(([k, v]) => { if (v !== "") payload[k] = v; });
      ["free_days","demurrage_per_day","weight_kg","volume_cbm"].forEach(k => {
        if (payload[k]) payload[k] = Number(payload[k]);
      });
      await api.post("/containers", payload);
      toast.success("Container added");
      setShowNew(false);
      load();
    } catch { toast.error("Failed to create"); }
    finally { setSaving(false); }
  };

  // Stats
  const inTransit  = ctns.filter(c => c.status === "in_transit").length;
  const atPort     = ctns.filter(c => c.status === "at_port").length;
  const demurrage  = ctns.filter(c => demurrageDays(c) > 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Container className="w-6 h-6 text-violet-400" /> Container Management
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Track containers, demurrage & port status</p>
        </div>
        <motion.button onClick={() => setShowNew(true)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
          <Plus className="w-4 h-4" /> Add Container
        </motion.button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        <KPICard label="Total" value={total} color="#7c3aed" />
        <KPICard label="In Transit" value={inTransit} color="#f97316" />
        <KPICard label="At Port" value={atPort} color="#eab308" />
        <div className={`rounded-2xl border p-4 ${demurrage.length > 0 ? "border-red-500/30" : "border-white/[0.07]"}`}
          style={{ background: demurrage.length > 0 ? "#ef444410" : "rgba(255,255,255,0.02)" }}>
          <p className="text-xs text-gray-500 flex items-center gap-1">
            {demurrage.length > 0 && <AlertTriangle className="w-3 h-3 text-red-400" />} Demurrage Alert
          </p>
          <p className={`text-3xl font-bold mt-1 ${demurrage.length > 0 ? "text-red-400" : "text-gray-400"}`}>
            {demurrage.length}
          </p>
        </div>
      </div>

      {/* Demurrage alerts banner */}
      {demurrage.length > 0 && (
        <div className="rounded-2xl border border-red-500/30 p-4 flex items-start gap-3" style={{ background: "#ef444408" }}>
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-400">Demurrage Warning</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {demurrage.map(c => `${c.container_no} (${demurrageDays(c)}d @ $${c.demurrage_per_day ?? 0}/day)`).join(" · ")}
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search container no, job ref…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <select value={statusF} onChange={e => { setStatusF(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : ctns.length === 0 ? (
          <div className="text-center py-16">
            <Container className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
            <p className="text-gray-500">No containers yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Container No","Type","Status","Route","ETA","Free Days / Demurrage","Job Ref"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {ctns.map(c => {
                  const st = STATUS_CFG[c.status] ?? STATUS_CFG.empty;
                  const dmDays = demurrageDays(c);
                  return (
                    <tr key={c.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-bold text-white font-mono">{c.container_no}</p>
                        {c.seal_no && <p className="text-xs text-gray-600">Seal: {c.seal_no}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-300 text-xs font-mono font-semibold">{c.container_type}</span>
                        {c.shipping_line && <p className="text-xs text-gray-600 mt-0.5">{c.shipping_line}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: `${st.color}15` }}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400">{c.port_of_loading || "—"} → {c.port_of_discharge || "—"}</p>
                        {c.vessel && <p className="text-xs text-gray-600">{c.vessel}{c.voyage ? ` / ${c.voyage}` : ""}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {c.eta ? new Date(c.eta).toLocaleDateString() : "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400">Free: {c.free_days ?? 5}d</p>
                        {dmDays > 0 ? (
                          <p className="text-xs text-red-400 font-semibold flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            {dmDays}d @ ${c.demurrage_per_day ?? 0}/d
                            = ${(dmDays * (c.demurrage_per_day ?? 0)).toLocaleString()}
                          </p>
                        ) : (
                          <p className="text-xs text-emerald-400 mt-0.5">No demurrage</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-blue-400">{c.job_ref || "—"}</p>
                        {c.commodity && <p className="text-xs text-gray-600 mt-0.5">{c.commodity}</p>}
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
          <p className="text-xs text-gray-600">Showing {((page-1)*20)+1}–{Math.min(page*20,total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page===1} onClick={() => setPage(p=>p-1)} className={PGBTN}>Previous</button>
            <button disabled={page*20>=total} onClick={() => setPage(p=>p+1)} className={PGBTN}>Next</button>
          </div>
        </div>
      )}

      {/* New Container Modal */}
      <AnimatePresence>
        {showNew && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNew(false)} />
            <motion.div className="relative w-full max-w-2xl rounded-2xl border border-white/[0.1] p-6 space-y-5 overflow-y-auto max-h-[90vh]"
              style={{ background: "#0f0f1a" }}
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">Add Container</h2>
                <button onClick={() => setShowNew(false)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <MF label="Container No *" value={form.container_no} onChange={v => f("container_no", v)} placeholder="TCKU1234567" />
                <MF label="Seal No" value={form.seal_no} onChange={v => f("seal_no", v)} placeholder="Optional" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Container Type</label>
                  <select value={form.container_type} onChange={e => f("container_type", e.target.value)} className={`${SEL} w-full`}>
                    {CONTAINER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Status</label>
                  <select value={form.status} onChange={e => f("status", e.target.value)} className={`${SEL} w-full`}>
                    {Object.entries(STATUS_CFG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <MF label="Job Ref" value={form.job_ref} onChange={v => f("job_ref", v)} placeholder="JOB-2025-001" />
                <MF label="Shipping Line" value={form.shipping_line} onChange={v => f("shipping_line", v)} placeholder="MSC, Maersk..." />
                <MF label="Vessel" value={form.vessel} onChange={v => f("vessel", v)} />
                <MF label="Voyage" value={form.voyage} onChange={v => f("voyage", v)} />
                <MF label="Port of Loading" value={form.port_of_loading} onChange={v => f("port_of_loading", v)} placeholder="PKKHI" />
                <MF label="Port of Discharge" value={form.port_of_discharge} onChange={v => f("port_of_discharge", v)} placeholder="USLAX" />
                <MF label="ETA" value={form.eta} onChange={v => f("eta", v)} type="date" />
                <MF label="Discharge Date" value={form.discharge_date} onChange={v => f("discharge_date", v)} type="date" />
                <MF label="Free Days" value={form.free_days} onChange={v => f("free_days", v)} type="number" />
                <MF label="Demurrage/Day ($)" value={form.demurrage_per_day} onChange={v => f("demurrage_per_day", v)} type="number" />
                <MF label="Weight (kg)" value={form.weight_kg} onChange={v => f("weight_kg", v)} type="number" />
                <MF label="Volume (CBM)" value={form.volume_cbm} onChange={v => f("volume_cbm", v)} type="number" />
              </div>
              <MF label="Commodity" value={form.commodity} onChange={v => f("commodity", v)} />
              <div className="space-y-1.5">
                <label className="text-xs text-gray-500">Notes</label>
                <textarea value={form.notes} onChange={e => f("notes", e.target.value)}
                  rows={2} className={`${INP} w-full`} />
              </div>

              <div className="flex gap-3 pt-2">
                <motion.button onClick={create} disabled={saving} whileHover={{ scale: 1.02 }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  {saving ? "Adding…" : "Add Container"}
                </motion.button>
                <button onClick={() => setShowNew(false)}
                  className="px-5 py-2.5 rounded-xl text-sm text-gray-400 border border-white/[0.08] hover:bg-white/5">
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function KPICard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: `${color}30`, background: `${color}08` }}>
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
      <p className="text-3xl font-bold mt-1" style={{ color }}>{value}</p>
    </div>
  );
}

function MF({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-gray-500">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className={`${INP} w-full`} />
    </div>
  );
}

const INP = "bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/50";
const SEL = "bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const PGBTN = "px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors";
