"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { UserCheck, Plus, RefreshCw, Phone, AlertTriangle } from "lucide-react";

interface Driver {
  id: string;
  name: string;
  phone?: string;
  license_no?: string;
  license_expiry?: string;
  status: string;
  notes?: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: "#10b981", on_trip: "#f97316", off_duty: "#6b7280", inactive: "#ef4444",
};
const STATUS_LABELS: Record<string, string> = {
  active: "Active", on_trip: "On Trip", off_duty: "Off Duty", inactive: "Inactive",
};

export default function DriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/fleet/drivers");
      setDrivers(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load drivers"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const expiringSoon = (date?: string) => {
    if (!date) return false;
    const diff = (new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  };

  const initials = (name: string) => name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <UserCheck className="w-6 h-6 text-cyan-400" /> Drivers
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} drivers registered</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #06b6d4, #0891b2)" }}>
            <Plus className="w-4 h-4" /> Add Driver
          </motion.button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : drivers.length === 0 ? (
        <div className="text-center py-16">
          <UserCheck className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No drivers yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {drivers.map(d => {
            const licExpiring = expiringSoon(d.license_expiry);
            const color = STATUS_COLORS[d.status] ?? "#6b7280";
            return (
              <motion.div key={d.id} whileHover={{ y: -2 }}
                className="rounded-2xl border border-white/[0.07] p-4"
                style={{ background: "rgba(255,255,255,0.02)" }}>
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-sm font-bold text-white"
                    style={{ background: `${color}30`, border: `2px solid ${color}40` }}>
                    {initials(d.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <p className="text-base font-bold text-white">{d.name}</p>
                      <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize shrink-0"
                        style={{ color, background: `${color}20` }}>
                        {STATUS_LABELS[d.status] ?? d.status}
                      </span>
                    </div>
                    {d.phone && (
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                        <Phone className="w-3 h-3" /> {d.phone}
                      </p>
                    )}
                    {d.license_no && (
                      <p className="text-xs text-gray-600 mt-0.5">License: {d.license_no}</p>
                    )}
                    {d.license_expiry && (
                      <p className="text-xs mt-0.5" style={{ color: licExpiring ? "#f59e0b" : "#4b5563" }}>
                        Expires: {new Date(d.license_expiry).toLocaleDateString()}
                      </p>
                    )}
                    {licExpiring && (
                      <div className="flex items-center gap-1 text-xs text-amber-400 mt-1">
                        <AlertTriangle className="w-3 h-3" /> License expiring soon
                      </div>
                    )}
                    {d.notes && <p className="text-xs text-gray-700 mt-1.5 line-clamp-1">{d.notes}</p>}
                  </div>
                </div>
                <div className="flex gap-2 mt-3 pt-3 border-t border-white/[0.06]">
                  <button onClick={() => setEditing(d)}
                    className="flex-1 text-xs text-blue-400 hover:text-blue-300 py-1.5 rounded-lg hover:bg-blue-500/10 transition-colors">
                    Edit
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {(showNew || editing) && (
        <DriverModal initial={editing} onClose={() => { setShowNew(false); setEditing(null); }} onSaved={fetch} />
      )}
    </div>
  );
}

function DriverModal({ initial, onClose, onSaved }: { initial: Driver | null; onClose: () => void; onSaved: () => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    license_no: initial?.license_no ?? "",
    license_expiry: initial?.license_expiry ? initial.license_expiry.split("T")[0] : "",
    status: initial?.status ?? "active",
    notes: initial?.notes ?? "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) { toast.error("Name required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!payload.phone) delete payload.phone;
      if (!payload.license_no) delete payload.license_no;
      if (!payload.license_expiry) delete payload.license_expiry;
      else payload.license_expiry = new Date(form.license_expiry).toISOString();
      if (!payload.notes) delete payload.notes;

      if (initial) {
        await api.patch(`/fleet/drivers/${initial.id}`, payload);
        toast.success("Driver updated");
      } else {
        await api.post("/fleet/drivers", payload);
        toast.success("Driver added");
      }
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-500/60 transition-all";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-2xl border border-white/[0.08] p-6"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Driver" : "Add Driver"}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LBL}>Full Name *</label>
            <input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Muhammad Ali" className={INP} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Phone</label>
              <input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+92 300 1234567" className={INP} />
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)}
                className="w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
                <option value="active">Active</option>
                <option value="on_trip">On Trip</option>
                <option value="off_duty">Off Duty</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>License No</label>
              <input value={form.license_no} onChange={e => set("license_no", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>License Expiry</label>
              <input type="date" value={form.license_expiry} onChange={e => set("license_expiry", e.target.value)} className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Notes</label>
            <textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} className={`${INP} resize-none`} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #06b6d4, #0891b2)" }}>
              {loading ? "Saving…" : initial ? "Update" : "Add Driver"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
