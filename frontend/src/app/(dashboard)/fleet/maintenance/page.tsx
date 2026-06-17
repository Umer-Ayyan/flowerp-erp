"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Wrench, Plus, RefreshCw, CheckCircle2, Clock, AlertCircle } from "lucide-react";

interface Maintenance {
  id: string;
  vehicle_id: string;
  maintenance_type: string;
  status: string;
  description?: string;
  vendor?: string;
  scheduled_date?: string;
  completed_date?: string;
  cost?: number;
  odometer_km?: number;
}

const TYPE_LABELS: Record<string, string> = {
  routine: "Routine", oil_change: "Oil Change", tire: "Tire",
  brake: "Brake", engine: "Engine", electrical: "Electrical",
  body: "Body", other: "Other",
};
const TYPE_COLORS: Record<string, string> = {
  routine: "#6b7280", oil_change: "#f97316", tire: "#3b82f6",
  brake: "#ef4444", engine: "#dc2626", electrical: "#eab308",
  body: "#a855f7", other: "#6b7280",
};
const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  scheduled:   { label: "Scheduled",   color: "#3b82f6", icon: Clock },
  in_progress: { label: "In Progress", color: "#f97316", icon: AlertCircle },
  completed:   { label: "Completed",   color: "#10b981", icon: CheckCircle2 },
  cancelled:   { label: "Cancelled",   color: "#6b7280", icon: AlertCircle },
};

export default function MaintenancePage() {
  const [items, setItems]     = useState<Maintenance[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Maintenance | null>(null);
  const [vehicles, setVehicles] = useState<{id: string; registration_no: string}[]>([]);
  const [vehicleFilter, setVehicleFilter] = useState("");

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: "1", page_size: "50" };
      if (vehicleFilter) params.vehicle_id = vehicleFilter;
      const { data } = await api.get("/fleet/maintenance", { params });
      setItems(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load maintenance records"); }
    finally { setLoading(false); }
  }, [vehicleFilter]);

  useEffect(() => {
    fetch();
    api.get("/fleet/vehicles", { params: { page_size: "100" } }).then(r => setVehicles(r.data.items)).catch(() => {});
  }, [fetch]);

  // Stats
  const due = items.filter(i => i.status === "scheduled").length;
  const inProgress = items.filter(i => i.status === "in_progress").length;
  const totalCost = items.filter(i => i.cost).reduce((a, i) => a + (i.cost ?? 0), 0);

  const vehicleName = (id: string) => vehicles.find(v => v.id === id)?.registration_no ?? "Unknown";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Wrench className="w-6 h-6 text-amber-400" /> Maintenance
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} maintenance records</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
            <RefreshCw className="w-4 h-4" />
          </button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)" }}>
            <Plus className="w-4 h-4" /> Schedule Maintenance
          </motion.button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Scheduled", value: due, color: "#3b82f6" },
          { label: "In Progress", value: inProgress, color: "#f97316" },
          { label: "Total Cost", value: `$${totalCost.toLocaleString()}`, color: "#10b981" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border border-white/[0.07] p-4" style={{ background: `${s.color}08`, borderColor: `${s.color}20` }}>
            <p className="text-xs text-gray-500 uppercase tracking-wider">{s.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Vehicle filter */}
      <div className="flex gap-3">
        <select value={vehicleFilter} onChange={e => setVehicleFilter(e.target.value)}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Vehicles</option>
          {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_no}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Wrench className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No maintenance records yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(m => {
            const st = STATUS_CONFIG[m.status] ?? STATUS_CONFIG.scheduled;
            const StIcon = st.icon;
            const typeColor = TYPE_COLORS[m.maintenance_type] ?? "#6b7280";
            return (
              <motion.div key={m.id} whileHover={{ x: 2 }}
                className="flex items-center gap-4 p-4 rounded-2xl border border-white/[0.06]"
                style={{ background: "rgba(255,255,255,0.02)" }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: `${typeColor}20` }}>
                  <Wrench className="w-5 h-5" style={{ color: typeColor }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white">{vehicleName(m.vehicle_id)}</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ color: typeColor, background: `${typeColor}15` }}>
                      {TYPE_LABELS[m.maintenance_type] ?? m.maintenance_type}
                    </span>
                  </div>
                  {m.description && <p className="text-xs text-gray-500 mt-0.5">{m.description}</p>}
                  <div className="flex gap-4 mt-1 text-xs text-gray-600">
                    {m.vendor && <span>Vendor: {m.vendor}</span>}
                    {m.scheduled_date && <span>Scheduled: {new Date(m.scheduled_date).toLocaleDateString()}</span>}
                    {m.completed_date && <span>Completed: {new Date(m.completed_date).toLocaleDateString()}</span>}
                    {m.odometer_km && <span>{m.odometer_km.toLocaleString()} km</span>}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  {m.cost && <p className="text-sm font-semibold text-white">${m.cost.toLocaleString()}</p>}
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                    style={{ color: st.color, background: `${st.color}15` }}>
                    <StIcon className="w-3 h-3" /> {st.label}
                  </span>
                  <button onClick={() => setEditing(m)} className="text-xs text-blue-400 hover:text-blue-300">Edit</button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {(showNew || editing) && (
        <MaintenanceModal initial={editing} vehicles={vehicles}
          onClose={() => { setShowNew(false); setEditing(null); }} onSaved={fetch} />
      )}
    </div>
  );
}

function MaintenanceModal({ initial, vehicles, onClose, onSaved }: {
  initial: Maintenance | null;
  vehicles: {id: string; registration_no: string}[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    vehicle_id: initial?.vehicle_id ?? "",
    maintenance_type: initial?.maintenance_type ?? "routine",
    status: initial?.status ?? "scheduled",
    description: initial?.description ?? "",
    vendor: initial?.vendor ?? "",
    scheduled_date: initial?.scheduled_date ? initial.scheduled_date.split("T")[0] : "",
    completed_date: initial?.completed_date ? initial.completed_date.split("T")[0] : "",
    cost: initial?.cost?.toString() ?? "",
    odometer_km: initial?.odometer_km?.toString() ?? "",
    notes: "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicle_id) { toast.error("Select a vehicle"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        vehicle_id: form.vehicle_id,
        maintenance_type: form.maintenance_type,
        status: form.status,
      };
      if (form.description) payload.description = form.description;
      if (form.vendor) payload.vendor = form.vendor;
      if (form.scheduled_date) payload.scheduled_date = new Date(form.scheduled_date).toISOString();
      if (form.completed_date) payload.completed_date = new Date(form.completed_date).toISOString();
      if (form.cost) payload.cost = parseFloat(form.cost);
      if (form.odometer_km) payload.odometer_km = parseInt(form.odometer_km);

      if (initial) {
        await api.patch(`/fleet/maintenance/${initial.id}`, payload);
        toast.success("Updated");
      } else {
        await api.post("/fleet/maintenance", payload);
        toast.success("Maintenance scheduled");
      }
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-amber-500/60 transition-all";
  const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg rounded-2xl border border-white/[0.08] p-6"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Maintenance" : "Schedule Maintenance"}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LBL}>Vehicle *</label>
            <select value={form.vehicle_id} onChange={e => set("vehicle_id", e.target.value)} className={SEL} required>
              <option value="">— Select Vehicle —</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_no}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Type</label>
              <select value={form.maintenance_type} onChange={e => set("maintenance_type", e.target.value)} className={SEL}>
                {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)} className={SEL}>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div>
            <label className={LBL}>Description</label>
            <input value={form.description} onChange={e => set("description", e.target.value)} className={INP} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Vendor / Workshop</label>
              <input value={form.vendor} onChange={e => set("vendor", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Odometer (km)</label>
              <input type="number" value={form.odometer_km} onChange={e => set("odometer_km", e.target.value)} className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Scheduled Date</label>
              <input type="date" value={form.scheduled_date} onChange={e => set("scheduled_date", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Completed Date</label>
              <input type="date" value={form.completed_date} onChange={e => set("completed_date", e.target.value)} className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Cost (USD)</label>
            <input type="number" value={form.cost} onChange={e => set("cost", e.target.value)} placeholder="0.00" className={INP} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)" }}>
              {loading ? "Saving…" : initial ? "Update" : "Schedule"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
