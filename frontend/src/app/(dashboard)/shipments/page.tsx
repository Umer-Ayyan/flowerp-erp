"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { useSearchParams } from "next/navigation";
import {
  Ship, Plus, Search, Filter, RefreshCw,
  Plane, Truck, Train, ArrowRight, Clock,
  CheckCircle2, AlertCircle, XCircle, Package,
} from "lucide-react";

interface Shipment {
  id: string;
  reference_no: string;
  bl_number?: string;
  awb_number?: string;
  mode: string;
  freight_type?: string;
  status: string;
  shipper_name?: string;
  consignee_name?: string;
  origin_port?: string;
  destination_port?: string;
  origin_country?: string;
  destination_country?: string;
  carrier?: string;
  eta?: string;
  etd?: string;
  total_charges?: number;
  currency?: string;
  packages?: number;
  gross_weight_kg?: number;
  created_at: string;
}

const MODE_ICONS: Record<string, React.ElementType> = {
  air: Plane,
  sea: Ship,
  land: Truck,
  rail: Train,
};

const MODE_COLORS: Record<string, string> = {
  air: "#3b82f6",
  sea: "#06b6d4",
  land: "#f97316",
  rail: "#8b5cf6",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  draft:      { label: "Draft",      color: "#6b7280", bg: "#6b728015", icon: Clock },
  booked:     { label: "Booked",     color: "#3b82f6", bg: "#3b82f615", icon: CheckCircle2 },
  in_transit: { label: "In Transit", color: "#f97316", bg: "#f9731615", icon: ArrowRight },
  at_customs: { label: "At Customs", color: "#eab308", bg: "#eab30815", icon: AlertCircle },
  delivered:  { label: "Delivered",  color: "#10b981", bg: "#10b98115", icon: CheckCircle2 },
  cancelled:  { label: "Cancelled",  color: "#ef4444", bg: "#ef444415", icon: XCircle },
};

const STATS = [
  { key: "all",       label: "Total",      color: "#7c3aed" },
  { key: "in_transit",label: "In Transit", color: "#f97316" },
  { key: "at_customs",label: "At Customs", color: "#eab308" },
  { key: "delivered", label: "Delivered",  color: "#10b981" },
];

export default function ShipmentsPage() {
  const searchParams = useSearchParams();
  const [shipments, setShipments]   = useState<Shipment[]>([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");
  const [statusFilter, setStatus]   = useState("");
  const [modeFilter, setMode]       = useState("");
  const [page, setPage]             = useState(1);
  const [showNew, setShowNew]       = useState(searchParams.get("new") === "1");

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (modeFilter) params.mode = modeFilter;
      const { data } = await api.get("/shipments", { params });
      setShipments(data.items);
      setTotal(data.total);
    } catch {
      toast.error("Failed to load shipments");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, modeFilter]);

  useEffect(() => { fetchShipments(); }, [fetchShipments]);

  const statCounts = {
    all: total,
    in_transit: shipments.filter(s => s.status === "in_transit").length,
    at_customs: shipments.filter(s => s.status === "at_customs").length,
    delivered: shipments.filter(s => s.status === "delivered").length,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Ship className="w-6 h-6 text-blue-400" /> Shipments
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Track air, sea & land freight bookings</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}
        >
          <Plus className="w-4 h-4" /> New Shipment
        </motion.button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {STATS.map(({ key, label, color }) => (
          <motion.div key={key} whileHover={{ y: -2 }}
            className="rounded-2xl border border-white/[0.07] p-4 cursor-pointer"
            style={{ background: `${color}10`, borderColor: `${color}25` }}
            onClick={() => setStatus(key === "all" ? "" : key)}
          >
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{label}</p>
            <p className="text-3xl font-bold mt-1" style={{ color }}>
              {statCounts[key as keyof typeof statCounts]}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search reference, BL, shipper, consignee…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full"
          />
        </div>
        <select value={statusFilter} onChange={e => { setStatus(e.target.value); setPage(1); }}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select value={modeFilter} onChange={e => { setMode(e.target.value); setPage(1); }}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Modes</option>
          <option value="air">✈️ Air</option>
          <option value="sea">🚢 Sea</option>
          <option value="land">🚛 Land</option>
          <option value="rail">🚂 Rail</option>
        </select>
        <button onClick={fetchShipments} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : shipments.length === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <Ship className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-gray-500">No shipments yet</p>
            <p className="text-sm mt-1">Click "New Shipment" to create your first booking</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Reference", "Mode", "Shipper → Consignee", "Route", "ETA", "Status", "Charges"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {shipments.map(s => {
                  const ModeIcon = MODE_ICONS[s.mode] ?? Ship;
                  const modeColor = MODE_COLORS[s.mode] ?? "#6b7280";
                  const st = STATUS_CONFIG[s.status] ?? STATUS_CONFIG.draft;
                  const StIcon = st.icon;
                  return (
                    <tr key={s.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-white">{s.reference_no}</p>
                        <p className="text-xs text-gray-600">{s.bl_number || s.awb_number || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                            style={{ background: `${modeColor}20` }}>
                            <ModeIcon className="w-3.5 h-3.5" style={{ color: modeColor }} />
                          </div>
                          <span className="text-xs font-medium text-gray-400 capitalize">{s.mode}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-gray-300">{s.shipper_name || "—"}</p>
                        <p className="text-xs text-gray-600">{s.consignee_name || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1 text-xs text-gray-400">
                          <span>{s.origin_port || s.origin_country || "—"}</span>
                          <ArrowRight className="w-3 h-3 text-gray-600" />
                          <span>{s.destination_port || s.destination_country || "—"}</span>
                        </div>
                        {s.carrier && <p className="text-xs text-gray-600 mt-0.5">{s.carrier}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        {s.eta ? (
                          <p className="text-xs text-gray-400">{new Date(s.eta).toLocaleDateString()}</p>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: st.bg }}>
                          <StIcon className="w-3 h-3" />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {s.total_charges ? (
                          <p className="text-sm font-semibold text-white">
                            {s.currency} {s.total_charges.toLocaleString()}
                          </p>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-600">Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors">
              Previous
            </button>
            <button disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors">
              Next
            </button>
          </div>
        </div>
      )}

      {/* New Shipment Modal */}
      {showNew && <NewShipmentModal onClose={() => setShowNew(false)} onCreated={fetchShipments} />}
    </div>
  );
}


function NewShipmentModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    mode: "sea",
    status: "draft",
    currency: "USD",
    reference_no: "",
    shipper_name: "",
    consignee_name: "",
    origin_port: "",
    destination_port: "",
    carrier: "",
    eta: "",
    description: "",
    freight_charges: "",
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!payload.reference_no) delete payload.reference_no;
      if (payload.eta) payload.eta = new Date(form.eta).toISOString();
      else delete payload.eta;
      if (payload.freight_charges) payload.freight_charges = parseFloat(form.freight_charges);
      else delete payload.freight_charges;

      await api.post("/shipments", payload);
      toast.success("Shipment created");
      onCreated();
      onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to create shipment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl rounded-2xl border border-white/[0.08] p-6 overflow-y-auto max-h-[90vh]"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Ship className="w-5 h-5 text-blue-400" /> New Shipment
          </h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white transition-colors text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Mode *</label>
              <select value={form.mode} onChange={e => set("mode", e.target.value)} className={SEL}>
                <option value="sea">🚢 Sea</option>
                <option value="air">✈️ Air</option>
                <option value="land">🚛 Land</option>
                <option value="rail">🚂 Rail</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Status</label>
              <select value={form.status} onChange={e => set("status", e.target.value)} className={SEL}>
                <option value="draft">Draft</option>
                <option value="booked">Booked</option>
                <option value="in_transit">In Transit</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Reference No</label>
              <input value={form.reference_no} onChange={e => set("reference_no", e.target.value)}
                placeholder="Auto-generated if blank" className={INP} />
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Carrier</label>
              <input value={form.carrier} onChange={e => set("carrier", e.target.value)}
                placeholder="Maersk, FedEx, etc." className={INP} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Shipper</label>
              <input value={form.shipper_name} onChange={e => set("shipper_name", e.target.value)}
                placeholder="Shipper company name" className={INP} />
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Consignee</label>
              <input value={form.consignee_name} onChange={e => set("consignee_name", e.target.value)}
                placeholder="Consignee company name" className={INP} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Origin Port</label>
              <input value={form.origin_port} onChange={e => set("origin_port", e.target.value)}
                placeholder="CNSHA, PKKAR…" className={INP} />
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Destination Port</label>
              <input value={form.destination_port} onChange={e => set("destination_port", e.target.value)}
                placeholder="USLAX, AEDXB…" className={INP} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">ETA</label>
              <input type="date" value={form.eta} onChange={e => set("eta", e.target.value)} className={INP} />
            </div>
            <div>
              <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Freight Charges ({form.currency})</label>
              <input type="number" value={form.freight_charges} onChange={e => set("freight_charges", e.target.value)}
                placeholder="0.00" className={INP} />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Description</label>
            <textarea value={form.description} onChange={e => set("description", e.target.value)}
              placeholder="Cargo description…" rows={2} className={`${INP} resize-none`} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-all">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}>
              {loading ? "Creating…" : "Create Shipment"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-500/60 transition-all";
const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
