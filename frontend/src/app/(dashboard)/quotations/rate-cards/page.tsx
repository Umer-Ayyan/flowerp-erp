"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { ScrollText, Plus, Search, RefreshCw, X, Trash2, CheckCircle2, XCircle } from "lucide-react";

interface RateLine {
  description: string;
  unit: string;
  rate: number;
  currency: string;
}

interface RateCard {
  id: string;
  name: string;
  origin: string;
  destination: string;
  mode?: string;
  carrier?: string;
  incoterms?: string;
  effective_from?: string;
  effective_to?: string;
  is_active: boolean;
  rate_lines?: RateLine[];
  notes?: string;
  created_at: string;
}

export default function RateCardsPage() {
  const [cards, setCards]     = useState<RateCard[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [rateLines, setRateLines] = useState<RateLine[]>([]);
  const [form, setForm] = useState<Record<string, string>>({
    name: "", origin: "", destination: "", mode: "sea",
    carrier: "", incoterms: "", effective_from: "", effective_to: "",
    notes: "", is_active: "true"
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      const { data } = await api.get("/rate-cards", { params });
      setCards(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load rate cards"); }
    finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const addLine = () => setRateLines(p => [...p, { description: "", unit: "per container", rate: 0, currency: "USD" }]);
  const removeLine = (i: number) => setRateLines(p => p.filter((_, idx) => idx !== i));
  const updateLine = (i: number, k: keyof RateLine, v: string | number) =>
    setRateLines(p => p.map((l, idx) => idx === i ? { ...l, [k]: v } : l));

  const create = async () => {
    if (!form.name.trim()) { toast.error("Rate card name is required"); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(form).forEach(([k, v]) => {
        if (v !== "") payload[k] = k === "is_active" ? v === "true" : v;
      });
      if (rateLines.length > 0) payload.rate_lines = rateLines;
      await api.post("/rate-cards", payload);
      toast.success("Rate card created");
      setShowNew(false);
      setRateLines([]);
      setForm({ name: "", origin: "", destination: "", mode: "sea", carrier: "", incoterms: "", effective_from: "", effective_to: "", notes: "", is_active: "true" });
      load();
    } catch { toast.error("Failed to create"); }
    finally { setSaving(false); }
  };

  const toggleActive = async (card: RateCard) => {
    try {
      await api.patch(`/rate-cards/${card.id}`, { is_active: !card.is_active });
      toast.success(card.is_active ? "Rate card deactivated" : "Rate card activated");
      load();
    } catch { toast.error("Failed to update"); }
  };

  const deleteCard = async (id: string) => {
    if (!confirm("Delete this rate card?")) return;
    try {
      await api.delete(`/rate-cards/${id}`);
      toast.success("Rate card deleted");
      load();
    } catch { toast.error("Failed to delete"); }
  };

  const active = cards.filter(c => c.is_active).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <ScrollText className="w-6 h-6 text-violet-400" /> Rate Cards
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Saved lane rates for quick quote generation</p>
        </div>
        <motion.button onClick={() => setShowNew(true)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
          <Plus className="w-4 h-4" /> New Rate Card
        </motion.button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <KPI label="Total Cards" value={total} color="#7c3aed" />
        <KPI label="Active" value={active} color="#10b981" />
        <KPI label="Inactive" value={total - active} color="#6b7280" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name, origin, destination…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Cards grid */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : cards.length === 0 ? (
        <div className="text-center py-16">
          <ScrollText className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No rate cards yet</p>
          <p className="text-xs text-gray-600 mt-1">Create rate templates for common lanes</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {cards.map(card => (
            <motion.div key={card.id} layout
              className={`rounded-2xl border p-5 space-y-3 ${card.is_active ? "border-violet-500/20" : "border-white/[0.07] opacity-60"}`}
              style={{ background: card.is_active ? "rgba(124,58,237,0.05)" : "rgba(255,255,255,0.02)" }}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-white">{card.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5 capitalize">{card.mode} · {card.carrier || "Any carrier"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleActive(card)} className="text-gray-500 hover:text-white">
                    {card.is_active
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      : <XCircle className="w-4 h-4 text-gray-600" />
                    }
                  </button>
                  <button onClick={() => deleteCard(card.id)} className="text-gray-600 hover:text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-lg bg-white/[0.04] text-gray-300">{card.origin || "Any"}</span>
                <span className="text-gray-600">→</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/[0.04] text-gray-300">{card.destination || "Any"}</span>
                {card.incoterms && <span className="px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-400">{card.incoterms}</span>}
              </div>

              {card.rate_lines && card.rate_lines.length > 0 && (
                <div className="space-y-1 border-t border-white/[0.06] pt-2">
                  {card.rate_lines.slice(0, 3).map((l, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">{l.description}</span>
                      <span className="text-white font-semibold">{l.currency} {Number(l.rate).toLocaleString()}<span className="text-gray-600 font-normal"> / {l.unit}</span></span>
                    </div>
                  ))}
                  {card.rate_lines.length > 3 && (
                    <p className="text-xs text-gray-600">+{card.rate_lines.length - 3} more lines</p>
                  )}
                </div>
              )}

              {(card.effective_from || card.effective_to) && (
                <p className="text-xs text-gray-600">
                  Valid: {card.effective_from ? new Date(card.effective_from).toLocaleDateString() : "—"}
                  {" – "}
                  {card.effective_to ? new Date(card.effective_to).toLocaleDateString() : "Open"}
                </p>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {total > 20 && (
        <div className="flex justify-between items-center">
          <p className="text-xs text-gray-600">Showing {((page-1)*20)+1}–{Math.min(page*20,total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page===1} onClick={() => setPage(p=>p-1)} className={PGBTN}>Previous</button>
            <button disabled={page*20>=total} onClick={() => setPage(p=>p+1)} className={PGBTN}>Next</button>
          </div>
        </div>
      )}

      {/* New Rate Card Modal */}
      <AnimatePresence>
        {showNew && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNew(false)} />
            <motion.div className="relative w-full max-w-2xl rounded-2xl border border-white/[0.1] p-6 space-y-5 overflow-y-auto max-h-[90vh]"
              style={{ background: "#0f0f1a" }}
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">New Rate Card</h2>
                <button onClick={() => setShowNew(false)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <MF label="Rate Card Name *" value={form.name} onChange={v => f("name", v)} placeholder="e.g. PKKHI-USLAX FCL 40HC MSC" />
                </div>
                <MF label="Origin" value={form.origin} onChange={v => f("origin", v)} placeholder="PKKHI" />
                <MF label="Destination" value={form.destination} onChange={v => f("destination", v)} placeholder="USLAX" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Mode</label>
                  <select value={form.mode} onChange={e => f("mode", e.target.value)} className={`${SEL} w-full`}>
                    <option value="sea">Sea</option><option value="air">Air</option><option value="land">Land</option>
                  </select>
                </div>
                <MF label="Carrier" value={form.carrier} onChange={v => f("carrier", v)} placeholder="MSC, Maersk..." />
                <MF label="Incoterms" value={form.incoterms} onChange={v => f("incoterms", v)} placeholder="FOB" />
                <MF label="Effective From" value={form.effective_from} onChange={v => f("effective_from", v)} type="date" />
                <MF label="Effective To" value={form.effective_to} onChange={v => f("effective_to", v)} type="date" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Active</label>
                  <select value={form.is_active} onChange={e => f("is_active", e.target.value)} className={`${SEL} w-full`}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Rate Lines */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Rate Lines</p>
                  <button type="button" onClick={addLine}
                    className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300">
                    <Plus className="w-3.5 h-3.5" /> Add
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
                  {saving ? "Creating…" : "Create Rate Card"}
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
