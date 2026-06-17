"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { MapPin, Search, Ship, Plane, Truck, Train, ArrowRight, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";

interface Shipment {
  id: string;
  reference_no: string;
  bl_number?: string;
  awb_number?: string;
  mode: string;
  status: string;
  carrier?: string;
  vessel_flight?: string;
  origin_port?: string;
  destination_port?: string;
  origin_country?: string;
  destination_country?: string;
  etd?: string;
  eta?: string;
  atd?: string;
  ata?: string;
  shipper_name?: string;
  consignee_name?: string;
  packages?: number;
  gross_weight_kg?: number;
}

const MODE_ICONS: Record<string, React.ElementType> = {
  air: Plane, sea: Ship, land: Truck, rail: Train,
};
const MODE_COLORS: Record<string, string> = {
  air: "#3b82f6", sea: "#06b6d4", land: "#f97316", rail: "#8b5cf6",
};

const TRACK_STATUSES = ["booked", "in_transit", "at_customs", "delivered"];
const STATUS_STEP: Record<string, number> = {
  draft: 0, booked: 1, in_transit: 2, at_customs: 3, delivered: 4, cancelled: -1,
};
const STATUS_LABELS: Record<string, string> = {
  draft: "Draft", booked: "Booked", in_transit: "In Transit",
  at_customs: "At Customs", delivered: "Delivered", cancelled: "Cancelled",
};

export default function TrackingPage() {
  const [search, setSearch]   = useState("");
  const [results, setResults] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Shipment | null>(null);

  // Load active shipments on mount
  const fetchActive = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/shipments", {
        params: { page: "1", page_size: "20", status: "in_transit" }
      });
      const customs = await api.get("/shipments", { params: { page: "1", page_size: "20", status: "at_customs" } });
      setResults([...data.items, ...customs.data.items]);
    } catch { toast.error("Failed to load shipments"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchActive(); }, [fetchActive]);

  const handleSearch = async () => {
    if (!search.trim()) { fetchActive(); return; }
    setLoading(true);
    try {
      const { data } = await api.get("/shipments", { params: { search, page_size: "20" } });
      setResults(data.items);
      if (data.items.length === 1) setSelected(data.items[0]);
    } catch { toast.error("Search failed"); }
    finally { setLoading(false); }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <MapPin className="w-6 h-6 text-blue-400" /> Shipment Tracking
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Real-time status of active shipments</p>
        </div>
        <button onClick={fetchActive} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Search bar */}
      <div className="flex gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-3 flex-1">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
            placeholder="Search by reference no, BL, AWB, shipper, consignee…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full"
          />
        </div>
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={handleSearch}
          className="px-5 py-3 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}>
          Track
        </motion.button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Results list */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            {loading ? "Loading…" : `${results.length} shipments`}
          </p>
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-12">
              <Ship className="w-10 h-10 mx-auto mb-3 opacity-20 text-gray-500" />
              <p className="text-gray-600 text-sm">No active shipments found</p>
            </div>
          ) : (
            results.map(s => {
              const ModeIcon = MODE_ICONS[s.mode] ?? Ship;
              const modeColor = MODE_COLORS[s.mode] ?? "#6b7280";
              const isSelected = selected?.id === s.id;
              return (
                <motion.div key={s.id} whileHover={{ x: 3 }}
                  onClick={() => setSelected(s)}
                  className="p-4 rounded-xl border cursor-pointer transition-all duration-200"
                  style={{
                    background: isSelected ? `${modeColor}15` : "rgba(255,255,255,0.02)",
                    borderColor: isSelected ? `${modeColor}40` : "rgba(255,255,255,0.07)",
                  }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: `${modeColor}20` }}>
                      <ModeIcon className="w-4 h-4" style={{ color: modeColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white">{s.reference_no}</p>
                      <p className="text-xs text-gray-500">{s.bl_number || s.awb_number || s.carrier || "—"}</p>
                      <div className="flex items-center gap-1 text-xs text-gray-600 mt-1">
                        <span>{s.origin_port || s.origin_country || "—"}</span>
                        <ArrowRight className="w-3 h-3" />
                        <span>{s.destination_port || s.destination_country || "—"}</span>
                      </div>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Detail panel */}
        <div className="lg:col-span-2">
          {selected ? (
            <TrackingDetail shipment={selected} />
          ) : (
            <div className="rounded-2xl border border-white/[0.07] h-full flex items-center justify-center py-20"
              style={{ background: "rgba(255,255,255,0.01)" }}>
              <div className="text-center">
                <MapPin className="w-10 h-10 mx-auto mb-3 opacity-20 text-gray-500" />
                <p className="text-gray-600">Select a shipment to view tracking details</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: "#6b7280", booked: "#3b82f6", in_transit: "#f97316",
    at_customs: "#eab308", delivered: "#10b981", cancelled: "#ef4444",
  };
  const c = colors[status] ?? "#6b7280";
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize shrink-0"
      style={{ color: c, background: `${c}20` }}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function TrackingDetail({ shipment: s }: { shipment: Shipment }) {
  const ModeIcon = MODE_ICONS[s.mode] ?? Ship;
  const modeColor = MODE_COLORS[s.mode] ?? "#6b7280";
  const step = STATUS_STEP[s.status] ?? 0;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/[0.07] overflow-hidden"
      style={{ background: "rgba(255,255,255,0.02)" }}>
      {/* Header */}
      <div className="p-5 border-b border-white/[0.06]" style={{ background: `${modeColor}10` }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: `${modeColor}25` }}>
            <ModeIcon className="w-6 h-6" style={{ color: modeColor }} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">{s.reference_no}</h2>
            <p className="text-sm text-gray-400">{s.bl_number ? `BL: ${s.bl_number}` : s.awb_number ? `AWB: ${s.awb_number}` : `Mode: ${s.mode.toUpperCase()}`}</p>
            {s.carrier && <p className="text-xs text-gray-600 mt-0.5">Carrier: {s.carrier} {s.vessel_flight ? `· ${s.vessel_flight}` : ""}</p>}
          </div>
          <StatusBadge status={s.status} />
        </div>
      </div>

      {/* Timeline */}
      {s.status !== "cancelled" && (
        <div className="p-5 border-b border-white/[0.06]">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Journey Progress</p>
          <div className="relative">
            <div className="absolute top-4 left-4 right-4 h-0.5 bg-white/[0.06]" />
            <div className="absolute top-4 left-4 h-0.5 bg-gradient-to-r from-blue-500 to-transparent transition-all duration-700"
              style={{ width: `${Math.max(0, (step - 1) / 3 * 100)}%` }} />
            <div className="flex justify-between relative">
              {TRACK_STATUSES.map((st, i) => {
                const stepNum = i + 1;
                const done = step >= stepNum;
                const active = step === stepNum;
                return (
                  <div key={st} className="flex flex-col items-center gap-2">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 z-10"
                      style={{
                        background: done ? "#3b82f6" : "rgba(255,255,255,0.05)",
                        borderColor: done ? "#3b82f6" : "rgba(255,255,255,0.1)",
                        boxShadow: active ? "0 0 12px #3b82f666" : "none",
                      }}>
                      {done ? <span className="text-white text-xs">✓</span> : <span className="text-gray-600 text-xs">{stepNum}</span>}
                    </div>
                    <span className="text-[10px] text-gray-500 text-center whitespace-nowrap">{STATUS_LABELS[st]}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Details grid */}
      <div className="p-5 grid grid-cols-2 gap-4">
        <InfoBlock label="Origin" value={[s.origin_port, s.origin_country].filter(Boolean).join(", ") || "—"} />
        <InfoBlock label="Destination" value={[s.destination_port, s.destination_country].filter(Boolean).join(", ") || "—"} />
        <InfoBlock label="Shipper" value={s.shipper_name || "—"} />
        <InfoBlock label="Consignee" value={s.consignee_name || "—"} />
        <InfoBlock label="ETD" value={s.etd ? new Date(s.etd).toLocaleDateString() : "—"} />
        <InfoBlock label="ETA" value={s.eta ? new Date(s.eta).toLocaleDateString() : "—"} />
        {s.atd && <InfoBlock label="Actual Departure" value={new Date(s.atd).toLocaleDateString()} highlight />}
        {s.ata && <InfoBlock label="Actual Arrival" value={new Date(s.ata).toLocaleDateString()} highlight />}
        {s.packages && <InfoBlock label="Packages" value={String(s.packages)} />}
        {s.gross_weight_kg && <InfoBlock label="Gross Weight" value={`${s.gross_weight_kg} kg`} />}
      </div>
    </motion.div>
  );
}

function InfoBlock({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-xs text-gray-600 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-sm font-medium" style={{ color: highlight ? "#10b981" : "#e5e7eb" }}>{value}</p>
    </div>
  );
}
