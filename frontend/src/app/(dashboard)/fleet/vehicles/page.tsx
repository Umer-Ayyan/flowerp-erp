"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Truck, Plus, RefreshCw, AlertTriangle } from "lucide-react";

interface Vehicle {
  id: string;
  registration_no: string;
  vehicle_type: string;
  make?: string;
  model?: string;
  year?: number;
  capacity_tons?: number;
  status: string;
  insurance_expiry?: string;
  fitness_expiry?: string;
}

const STATUS_COLORS: Record<string, string> = {
  available: "#10b981", on_trip: "#f97316", maintenance: "#eab308", inactive: "#6b7280",
};

const TYPE_LABELS: Record<string, string> = {
  truck: "Truck", trailer: "Trailer", container: "Container",
  van: "Van", pickup: "Pickup", flatbed: "Flatbed",
};

export default function VehiclesPage() {
  const [vehicles, setVehicles]   = useState<Vehicle[]>([]);
  const [total, setTotal]         = useState(0);
  const [loading, setLoading]     = useState(true);
  const [showNew, setShowNew]     = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/fleet/vehicles");
      setVehicles(data.items);
      setTotal(data.total);
    } catch { toast.error("Failed to load vehicles"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const expiringSoon = (date?: string) => {
    if (!date) return false;
    const diff = (new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-orange-400" /> Vehicles
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} vehicles in fleet</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
            <Plus className="w-4 h-4" /> Add Vehicle
          </motion.button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : vehicles.length === 0 ? (
        <div className="text-center py-16 text-gray-600">
          <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium text-gray-500">No vehicles yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {vehicles.map(v => {
            const insExpiring = expiringSoon(v.insurance_expiry);
            const fitExpiring = expiringSoon(v.fitness_expiry);
            return (
              <motion.div key={v.id} whileHover={{ y: -2 }}
                className="rounded-2xl border border-white/[0.07] p-4 space-y-3"
                style={{ background: "rgba(255,255,255,0.02)" }}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-base font-bold text-white">{v.registration_no}</p>
                    <p className="text-xs text-gray-500">{TYPE_LABELS[v.vehicle_type] ?? v.vehicle_type}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold capitalize"
                    style={{ color: STATUS_COLORS[v.status] ?? "#6b7280", background: `${STATUS_COLORS[v.status] ?? "#6b7280"}20` }}>
                    {v.status.replace("_", " ")}
                  </span>
                </div>
                {(v.make || v.model || v.year) && (
                  <p className="text-sm text-gray-400">
                    {[v.make, v.model, v.year].filter(Boolean).join(" ")}
                  </p>
                )}
                {v.capacity_tons && (
                  <p className="text-xs text-gray-600">Capacity: {v.capacity_tons} tons</p>
                )}
                {(insExpiring || fitExpiring) && (
                  <div className="flex items-center gap-1.5 text-xs text-yellow-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {insExpiring && "Insurance expiring soon"}
                    {fitExpiring && (insExpiring ? " · Fitness expiring soon" : "Fitness expiring soon")}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                  {v.insurance_expiry && (
                    <div>
                      <span className="block text-gray-700">Insurance</span>
                      {new Date(v.insurance_expiry).toLocaleDateString()}
                    </div>
                  )}
                  {v.fitness_expiry && (
                    <div>
                      <span className="block text-gray-700">Fitness</span>
                      {new Date(v.fitness_expiry).toLocaleDateString()}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {showNew && <NewVehicleModal onClose={() => setShowNew(false)} onCreated={fetch} />}
    </div>
  );
}

function NewVehicleModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    registration_no: "", vehicle_type: "truck", make: "", model: "", year: "",
    capacity_tons: "", status: "available", insurance_expiry: "", fitness_expiry: "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registration_no) { toast.error("Registration number required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (payload.year) payload.year = parseInt(form.year);
      else delete payload.year;
      if (payload.capacity_tons) payload.capacity_tons = parseFloat(form.capacity_tons);
      else delete payload.capacity_tons;
      if (!payload.insurance_expiry) delete payload.insurance_expiry;
      if (!payload.fitness_expiry) delete payload.fitness_expiry;
      await api.post("/fleet/vehicles", payload);
      toast.success("Vehicle added");
      onCreated();
      onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to add vehicle");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-orange-500/60 transition-all";
  const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg rounded-2xl border border-white/[0.08] p-6"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">Add Vehicle</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Registration No *</label>
              <input value={form.registration_no} onChange={e => set("registration_no", e.target.value)}
                placeholder="ABC-1234" className={INP} required />
            </div>
            <div>
              <label className={LBL}>Type</label>
              <select value={form.vehicle_type} onChange={e => set("vehicle_type", e.target.value)} className={SEL}>
                {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Make</label>
              <input value={form.make} onChange={e => set("make", e.target.value)} placeholder="Toyota" className={INP} />
            </div>
            <div>
              <label className={LBL}>Model</label>
              <input value={form.model} onChange={e => set("model", e.target.value)} placeholder="Hilux" className={INP} />
            </div>
            <div>
              <label className={LBL}>Year</label>
              <input type="number" value={form.year} onChange={e => set("year", e.target.value)} placeholder="2020" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Capacity (tons)</label>
              <input type="number" value={form.capacity_tons} onChange={e => set("capacity_tons", e.target.value)} placeholder="10.5" className={INP} />
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)} className={SEL}>
                <option value="available">Available</option>
                <option value="on_trip">On Trip</option>
                <option value="maintenance">Maintenance</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Insurance Expiry</label>
              <input type="date" value={form.insurance_expiry} onChange={e => set("insurance_expiry", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Fitness Expiry</label>
              <input type="date" value={form.fitness_expiry} onChange={e => set("fitness_expiry", e.target.value)} className={INP} />
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-all">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #f97316, #ea580c)" }}>
              {loading ? "Adding…" : "Add Vehicle"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
