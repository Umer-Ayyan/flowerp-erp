"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import { FileCheck, Plus, Search, RefreshCw, X, Trash2, ScrollText } from "lucide-react";

interface RateLine {
  description: string;
  unit: string;
  rate: number;
  currency: string;
  min_charge?: number;
}

interface Quotation {
  id: string;
  quote_no: string;
  customer_name: string;
  origin: string;
  destination: string;
  mode?: string;
  carrier?: string;
  incoterms?: string;
  valid_until?: string;
  status: string;
  rate_lines?: RateLine[];
  total_selling?: number;
  currency?: string;
  notes?: string;
  created_at: string;
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:    { label: "Draft",    color: "#6b7280" },
  sent:     { label: "Sent",     color: "#3b82f6" },
  accepted: { label: "Accepted", color: "#10b981" },
  rejected: { label: "Rejected", color: "#ef4444" },
  expired:  { label: "Expired",  color: "#f97316" },
};

export default function QuotationsPage() {
  const [quotes, setQuotes]   = useState<Quotation[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [rateLines, setRateLines] = useState<RateLine[]>([]);
  const [form, setForm] = useState<Record<string, string>>({
    customer_name: "", origin: "", destination: "", mode: "sea",
    carrier: "", incoterms: "FOB", valid_until: "", status: "draft",
    currency: "USD", notes: ""
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (statusF) params.status = statusF;
      const { data } = await api.get("/quotations", { params });
      setQuotes(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load quotations"); }
    finally { setLoading(false); }
  }, [page, search, statusF]);

  useEffect(() => { load(); }, [load]);

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const addLine = () => setRateLines(p => [...p, { description: "", unit: "per shipment", rate: 0, currency: "USD" }]);
  const removeLine = (i: number) => setRateLines(p => p.filter((_, idx) => idx !== i));
  const updateLine = (i: number, k: keyof RateLine, v: string | number) =>
    setRateLines(p => p.map((l, idx) => idx === i ? { ...l, [k]: v } : l));

  const totalSelling = rateLines.reduce((a, l) => a + (Number(l.rate) || 0), 0);

  const create = async () => {
    if (!form.customer_name.trim()) { toast.error("Customer name is required"); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(form).forEach(([k, v]) => { if (v !== "") payload[k] = v; });
      if (rateLines.length > 0) {
        payload.rate_lines = rateLines;
        payload.total_selling = totalSelling;
      }
      await api.post("/quotations", payload);
      toast.success("Quotation created");
      setShowNew(false);
      setRateLines([]);
      setForm({ customer_name: "", origin: "", destination: "", mode: "sea", carrier: "", incoterms: "FOB", valid_until: "", status: "draft", currency: "USD", notes: "" });
      load();
    } catch { toast.error("Failed to create"); }
    finally { setSaving(false); }
  };

  const accepted = quotes.filter(q => q.status === "accepted").length;
  const totalValue = quotes.reduce((a, q) => a + (q.total_selling ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <FileCheck className="w-6 h-6 text-violet-400" /> Quotations
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Customer freight quotes and rate management</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/quotations/rate-cards">
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-violet-500/30 text-sm text-violet-300 hover:bg-violet-500/10">
              <ScrollText className="w-4 h-4" /> Rate Cards
            </button>
          </Link>
          <motion.button onClick={() => setShowNew(true)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
            <Plus className="w-4 h-4" /> New Quote
          </motion.button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <KPI label="Total Quotes" value={total} color="#7c3aed" />
        <KPI label="Accepted" value={accepted} color="#10b981" />
        <div className="rounded-2xl border border-blue-500/20 p-4" style={{ background: "#3b82f610" }}>
          <p className="text-xs text-gray-500 uppercase tracking-wider">Pipeline Value</p>
          <p className="text-2xl font-bold text-blue-400 mt-1">${totalValue.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search quote no, customer…"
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
        ) : quotes.length === 0 ? (
          <div className="text-center py-16">
            <FileCheck className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
            <p className="text-gray-500">No quotations yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Quote No","Customer","Route","Mode","Rate Lines","Total","Valid Until","Status"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {quotes.map(q => {
                  const st = STATUS_CFG[q.status] ?? STATUS_CFG.draft;
                  const expired = q.valid_until && new Date(q.valid_until) < new Date() && q.status !== "accepted";
                  return (
                    <tr key={q.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-bold text-violet-400 font-mono">{q.quote_no}</p>
                        <p className="text-xs text-gray-600">{q.carrier || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-gray-200">{q.customer_name}</p>
                        {q.incoterms && <p className="text-xs text-gray-600">{q.incoterms}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400">{q.origin || "—"} → {q.destination || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-400 capitalize">{q.mode || "—"}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-400">{(q.rate_lines ?? []).length} line{(q.rate_lines ?? []).length !== 1 ? "s" : ""}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-white">${(q.total_selling ?? 0).toLocaleString()}</p>
                        <p className="text-xs text-gray-600">{q.currency ?? "USD"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className={`text-xs ${expired ? "text-red-400" : "text-gray-400"}`}>
                          {q.valid_until ? new Date(q.valid_until).toLocaleDateString() : "—"}
                          {expired && " ⚠️"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: `${st.color}15` }}>
                          {st.label}
                        </span>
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

      {/* New Quote Modal */}
      <AnimatePresence>
        {showNew && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNew(false)} />
            <motion.div className="relative w-full max-w-2xl rounded-2xl border border-white/[0.1] p-6 space-y-5 overflow-y-auto max-h-[90vh]"
              style={{ background: "#0f0f1a" }}
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">New Quotation</h2>
                <button onClick={() => setShowNew(false)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <MF label="Customer Name *" value={form.customer_name} onChange={v => f("customer_name", v)} placeholder="Customer company" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Status</label>
                  <select value={form.status} onChange={e => f("status", e.target.value)} className={`${SEL} w-full`}>
                    {Object.entries(STATUS_CFG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <MF label="Origin" value={form.origin} onChange={v => f("origin", v)} placeholder="PKKHI" />
                <MF label="Destination" value={form.destination} onChange={v => f("destination", v)} placeholder="USLAX" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Mode</label>
                  <select value={form.mode} onChange={e => f("mode", e.target.value)} className={`${SEL} w-full`}>
                    <option value="sea">Sea</option><option value="air">Air</option><option value="land">Land</option><option value="multimodal">Multimodal</option>
                  </select>
                </div>
                <MF label="Carrier" value={form.carrier} onChange={v => f("carrier", v)} placeholder="MSC, Maersk..." />
                <MF label="Incoterms" value={form.incoterms} onChange={v => f("incoterms", v)} placeholder="FOB, CIF..." />
                <MF label="Valid Until" value={form.valid_until} onChange={v => f("valid_until", v)} type="date" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Currency</label>
                  <select value={form.currency} onChange={e => f("currency", e.target.value)} className={`${SEL} w-full`}>
                    <option>USD</option><option>EUR</option><option>GBP</option><option>PKR</option><option>AED</option>
                  </select>
                </div>
              </div>

              {/* Rate Lines */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Rate Lines</p>
                  <button type="button" onClick={addLine}
                    className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300">
                    <Plus className="w-3.5 h-3.5" /> Add Line
                  </button>
                </div>
                {rateLines.map((l, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <input value={l.description} onChange={e => updateLine(i, "description", e.target.value)}
                      className={`${INP} col-span-4`} placeholder="Ocean Freight" />
                    <input value={l.unit} onChange={e => updateLine(i, "unit", e.target.value)}
                      className={`${INP} col-span-3`} placeholder="per container" />
                    <input type="number" value={l.rate || ""} onChange={e => updateLine(i, "rate", Number(e.target.value))}
                      className={`${INP} col-span-2`} placeholder="Rate" />
                    <select value={l.currency} onChange={e => updateLine(i, "currency", e.target.value)} className={`${SEL} col-span-2`}>
                      <option>USD</option><option>EUR</option><option>PKR</option>
                    </select>
                    <button type="button" onClick={() => removeLine(i)} className="col-span-1 text-red-400 hover:text-red-300 flex justify-center">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {rateLines.length > 0 && (
                  <div className="text-right text-xs text-gray-400 pt-1">
                    Total: <span className="text-white font-semibold">${totalSelling.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-gray-500">Notes</label>
                <textarea value={form.notes} onChange={e => f("notes", e.target.value)}
                  rows={2} className={`${INP} w-full`} />
              </div>

              <div className="flex gap-3 pt-2">
                <motion.button onClick={create} disabled={saving} whileHover={{ scale: 1.02 }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  {saving ? "Creating…" : "Create Quotation"}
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

function KPI({ label, value, color }: { label: string; value: number; color: string }) {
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
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${INP} w-full`} />
    </div>
  );
}

const INP = "bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/50";
const SEL = "bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const PGBTN = "px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors";
