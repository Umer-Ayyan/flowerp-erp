"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { MapPin, Plus, RefreshCw, ArrowRight, Clock, CheckCircle2, XCircle, Fuel } from "lucide-react";

interface Trip {
  id: string;
  trip_no: string;
  vehicle_id?: string;
  driver_id?: string;
  status: string;
  origin?: string;
  destination?: string;
  departure_at?: string;
  arrival_at?: string;
  distance_km?: number;
  fuel_used_liters?: number;
  fuel_cost?: number;
  cargo_description?: string;
  shipment_ref?: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  planned:     { label: "Planned",     color: "#3b82f6", icon: Clock },
  in_progress: { label: "In Progress", color: "#f97316", icon: ArrowRight },
  completed:   { label: "Completed",   color: "#10b981", icon: CheckCircle2 },
  cancelled:   { label: "Cancelled",   color: "#ef4444", icon: XCircle },
};

export default function TripsPage() {
  const [trips, setTrips]     = useState<Trip[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatus] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<Trip | null>(null);

  // Fetch vehicles & drivers for dropdowns
  const [vehicles, setVehicles] = useState<{id: string; registration_no: string}[]>([]);
  const [drivers, setDrivers]   = useState<{id: string; name: string}[]>([]);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: "1", page_size: "50" };
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get("/fleet/trips", { params });
      setTrips(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load trips"); }
    finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => {
    fetch();
    api.get("/fleet/vehicles", { params: { page_size: "100" } }).then(r => setVehicles(r.data.items)).catch(() => {});
    api.get("/fleet/drivers", { params: { page_size: "100" } }).then(r => setDrivers(r.data.items)).catch(() => {});
  }, [fetch]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this trip?")) return;
    await api.delete(`/fleet/trips/${id}`);
    toast.success("Deleted"); fetch();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <MapPin className="w-6 h-6 text-green-400" /> Trips
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} trips recorded</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
            <RefreshCw className="w-4 h-4" />
          </button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #22c55e, #16a34a)" }}>
            <Plus className="w-4 h-4" /> New Trip
          </motion.button>
        </div>
      </div>

      <div className="flex gap-3">
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : trips.length === 0 ? (
        <div className="text-center py-16">
          <MapPin className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No trips yet</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Trip No", "Route", "Departure", "Arrival", "Distance", "Fuel", "Status", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {trips.map(t => {
                  const st = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.planned;
                  const StIcon = st.icon;
                  return (
                    <tr key={t.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-white">{t.trip_no}</p>
                        {t.shipment_ref && <p className="text-xs text-gray-600">SHP: {t.shipment_ref}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1 text-xs text-gray-300">
                          <span className="truncate max-w-[80px]">{t.origin || "—"}</span>
                          <ArrowRight className="w-3 h-3 text-gray-600 shrink-0" />
                          <span className="truncate max-w-[80px]">{t.destination || "—"}</span>
                        </div>
                        {t.cargo_description && (
                          <p className="text-xs text-gray-600 mt-0.5 truncate max-w-[160px]">{t.cargo_description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {t.departure_at ? <p className="text-xs text-gray-400">{new Date(t.departure_at).toLocaleString()}</p> : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        {t.arrival_at ? <p className="text-xs text-gray-400">{new Date(t.arrival_at).toLocaleString()}</p> : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        {t.distance_km ? <p className="text-sm text-gray-300">{t.distance_km} km</p> : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        {t.fuel_used_liters ? (
                          <div>
                            <p className="text-xs text-gray-300 flex items-center gap-1"><Fuel className="w-3 h-3" />{t.fuel_used_liters}L</p>
                            {t.fuel_cost && <p className="text-xs text-gray-600">${t.fuel_cost.toLocaleString()}</p>}
                          </div>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: `${st.color}15` }}>
                          <StIcon className="w-3 h-3" /> {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-2">
                          <button onClick={() => setEditing(t)} className="text-xs text-blue-400 hover:text-blue-300">Edit</button>
                          <button onClick={() => handleDelete(t.id)} className="text-xs text-red-400/60 hover:text-red-400">Del</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(showNew || editing) && (
        <TripModal initial={editing} vehicles={vehicles} drivers={drivers}
          onClose={() => { setShowNew(false); setEditing(null); }} onSaved={fetch} />
      )}
    </div>
  );
}

function TripModal({ initial, vehicles, drivers, onClose, onSaved }: {
  initial: Trip | null;
  vehicles: {id: string; registration_no: string}[];
  drivers: {id: string; name: string}[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    trip_no: initial?.trip_no ?? "",
    vehicle_id: initial?.vehicle_id ?? "",
    driver_id: initial?.driver_id ?? "",
    status: initial?.status ?? "planned",
    origin: initial?.origin ?? "",
    destination: initial?.destination ?? "",
    departure_at: initial?.departure_at ? initial.departure_at.split("T")[0] : "",
    arrival_at: initial?.arrival_at ? initial.arrival_at.split("T")[0] : "",
    distance_km: initial?.distance_km?.toString() ?? "",
    fuel_used_liters: initial?.fuel_used_liters?.toString() ?? "",
    fuel_cost: initial?.fuel_cost?.toString() ?? "",
    cargo_description: initial?.cargo_description ?? "",
    shipment_ref: initial?.shipment_ref ?? "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {};
      if (form.trip_no) payload.trip_no = form.trip_no;
      if (form.vehicle_id) payload.vehicle_id = form.vehicle_id;
      if (form.driver_id) payload.driver_id = form.driver_id;
      payload.status = form.status;
      if (form.origin) payload.origin = form.origin;
      if (form.destination) payload.destination = form.destination;
      if (form.departure_at) payload.departure_at = new Date(form.departure_at).toISOString();
      if (form.arrival_at) payload.arrival_at = new Date(form.arrival_at).toISOString();
      if (form.distance_km) payload.distance_km = parseFloat(form.distance_km);
      if (form.fuel_used_liters) payload.fuel_used_liters = parseFloat(form.fuel_used_liters);
      if (form.fuel_cost) payload.fuel_cost = parseFloat(form.fuel_cost);
      if (form.cargo_description) payload.cargo_description = form.cargo_description;
      if (form.shipment_ref) payload.shipment_ref = form.shipment_ref;

      if (initial) {
        await api.patch(`/fleet/trips/${initial.id}`, payload);
        toast.success("Trip updated");
      } else {
        await api.post("/fleet/trips", payload);
        toast.success("Trip created");
      }
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to save");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-green-500/60 transition-all";
  const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl rounded-2xl border border-white/[0.08] p-6 overflow-y-auto max-h-[90vh]"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Trip" : "New Trip"}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Trip No</label>
              <input value={form.trip_no} onChange={e => set("trip_no", e.target.value)} placeholder="Auto-generated" className={INP} />
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)} className={SEL}>
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className={LBL}>Shipment Ref</label>
              <input value={form.shipment_ref} onChange={e => set("shipment_ref", e.target.value)} placeholder="SHP-XXXX" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Vehicle</label>
              <select value={form.vehicle_id} onChange={e => set("vehicle_id", e.target.value)} className={SEL}>
                <option value="">— Select Vehicle —</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_no}</option>)}
              </select>
            </div>
            <div>
              <label className={LBL}>Driver</label>
              <select value={form.driver_id} onChange={e => set("driver_id", e.target.value)} className={SEL}>
                <option value="">— Select Driver —</option>
                {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Origin</label>
              <input value={form.origin} onChange={e => set("origin", e.target.value)} placeholder="Karachi" className={INP} />
            </div>
            <div>
              <label className={LBL}>Destination</label>
              <input value={form.destination} onChange={e => set("destination", e.target.value)} placeholder="Lahore" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LBL}>Departure Date</label>
              <input type="date" value={form.departure_at} onChange={e => set("departure_at", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Arrival Date</label>
              <input type="date" value={form.arrival_at} onChange={e => set("arrival_at", e.target.value)} className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Distance (km)</label>
              <input type="number" value={form.distance_km} onChange={e => set("distance_km", e.target.value)} placeholder="0" className={INP} />
            </div>
            <div>
              <label className={LBL}>Fuel Used (L)</label>
              <input type="number" value={form.fuel_used_liters} onChange={e => set("fuel_used_liters", e.target.value)} placeholder="0" className={INP} />
            </div>
            <div>
              <label className={LBL}>Fuel Cost</label>
              <input type="number" value={form.fuel_cost} onChange={e => set("fuel_cost", e.target.value)} placeholder="0.00" className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Cargo Description</label>
            <textarea value={form.cargo_description} onChange={e => set("cargo_description", e.target.value)} rows={2} className={`${INP} resize-none`} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #22c55e, #16a34a)" }}>
              {loading ? "Saving…" : initial ? "Update" : "Create Trip"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
