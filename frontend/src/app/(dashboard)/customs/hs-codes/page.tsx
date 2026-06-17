"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Search, Plus, BookOpen, Tag, Globe, Building2 } from "lucide-react";

interface HSCodeItem {
  id: string;
  code: string;
  description: string;
  unit?: string;
  duty_rate?: number;
  notes?: string;
  is_custom: boolean;
}

export default function HSCodesPage() {
  const [items, setItems]     = useState<HSCodeItem[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery]     = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "30" };
      if (query) params.q = query;
      const { data } = await api.get("/customs/hs-codes", { params });
      setItems(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load HS codes"); }
    finally { setLoading(false); }
  }, [page, query]);

  useEffect(() => { fetch(); }, [fetch]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetch(); }, 400);
    return () => clearTimeout(t);
  }, [query]); // eslint-disable-line

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-blue-400" /> HS Code Lookup
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Harmonized System codes for customs classification</p>
        </div>
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}>
          <Plus className="w-4 h-4" /> Add Custom Code
        </motion.button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-3">
        <Search className="w-4 h-4 text-gray-600 shrink-0" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by HS code or description…  e.g. 8471 or laptop"
          className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full"
        />
      </div>

      <div className="flex items-center gap-3 text-xs text-gray-600">
        <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> Global codes (standard)</span>
        <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> Custom codes (your org)</span>
        <span className="ml-auto">{total} codes found</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(h => (
            <motion.div key={h.id} whileHover={{ x: 2 }}
              className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] transition-colors hover:bg-white/[0.03]"
              style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="w-24 shrink-0">
                <span className="font-mono text-sm font-bold text-white bg-white/[0.08] px-2 py-0.5 rounded">
                  {h.code}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-300 leading-relaxed">{h.description}</p>
                {h.notes && <p className="text-xs text-gray-600 mt-1">{h.notes}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0 text-right">
                {h.unit && (
                  <div className="text-center">
                    <p className="text-[10px] text-gray-600 uppercase">Unit</p>
                    <p className="text-xs text-gray-400">{h.unit}</p>
                  </div>
                )}
                {h.duty_rate !== undefined && h.duty_rate !== null && (
                  <div className="text-center">
                    <p className="text-[10px] text-gray-600 uppercase">Duty</p>
                    <p className="text-sm font-bold text-amber-400">{h.duty_rate}%</p>
                  </div>
                )}
                <div className="flex items-center gap-1 text-[10px]" style={{ color: h.is_custom ? "#a855f7" : "#6b7280" }}>
                  {h.is_custom ? <Building2 className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                  {h.is_custom ? "Custom" : "Global"}
                </div>
              </div>
            </motion.div>
          ))}
          {items.length === 0 && !loading && (
            <div className="text-center py-12">
              <Tag className="w-10 h-10 mx-auto mb-3 opacity-20 text-gray-500" />
              <p className="text-gray-500">No HS codes found for "{query}"</p>
              <p className="text-xs text-gray-600 mt-1">Add a custom code using the button above</p>
            </div>
          )}
        </div>
      )}

      {total > 30 && (
        <div className="flex justify-between">
          <p className="text-xs text-gray-600">Showing {((page - 1) * 30) + 1}–{Math.min(page * 30, total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5">Previous</button>
            <button disabled={page * 30 >= total} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5">Next</button>
          </div>
        </div>
      )}

      {showNew && <AddHSCodeModal onClose={() => setShowNew(false)} onSaved={fetch} />}
    </div>
  );
}

function AddHSCodeModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ code: "", description: "", unit: "", duty_rate: "", notes: "" });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code || !form.description) { toast.error("Code and description required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { code: form.code, description: form.description };
      if (form.unit) payload.unit = form.unit;
      if (form.duty_rate) payload.duty_rate = parseFloat(form.duty_rate);
      if (form.notes) payload.notes = form.notes;
      await api.post("/customs/hs-codes", payload);
      toast.success("HS Code added");
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to add");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500/60 transition-all";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-2xl border border-white/[0.08] p-6"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">Add Custom HS Code</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>HS Code *</label>
              <input value={form.code} onChange={e => set("code", e.target.value)} placeholder="e.g. 8471.30" className={INP} required />
            </div>
            <div>
              <label className={LBL}>Unit</label>
              <input value={form.unit} onChange={e => set("unit", e.target.value)} placeholder="kg, pieces, liters" className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Description *</label>
            <textarea value={form.description} onChange={e => set("description", e.target.value)}
              placeholder="Description of goods…" rows={2} className={`${INP} resize-none`} required />
          </div>
          <div>
            <label className={LBL}>Duty Rate (%)</label>
            <input type="number" step="0.01" value={form.duty_rate} onChange={e => set("duty_rate", e.target.value)} placeholder="0.00" className={INP} />
          </div>
          <div>
            <label className={LBL}>Notes</label>
            <input value={form.notes} onChange={e => set("notes", e.target.value)} className={INP} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}>
              {loading ? "Adding…" : "Add Code"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
