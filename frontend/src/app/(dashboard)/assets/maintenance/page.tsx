"use client";

import { useState, useEffect, useCallback } from "react";
import { api, getErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Wrench, Plus, RefreshCw, Search, Clock, CheckCircle2,
  AlertTriangle, XCircle,
} from "lucide-react";

interface MaintenanceRecord {
  id: string;
  asset_id: string;
  asset_name?: string;
  maintenance_type: string;
  description?: string;
  scheduled_date?: string;
  completed_date?: string;
  done_by?: string;
  cost?: number;
  status: "pending" | "in_progress" | "completed" | "overdue" | "cancelled";
  next_maintenance_date?: string;
  findings?: string;
  parts_replaced?: string;
}

interface AssetBasic {
  id: string;
  asset_code: string;
  name: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending:     { label: "Pending",     color: "#3b82f6", icon: Clock },
  in_progress: { label: "In Progress", color: "#f97316", icon: Clock },
  completed:   { label: "Completed",   color: "#10b981", icon: CheckCircle2 },
  overdue:     { label: "Overdue",     color: "#ef4444", icon: AlertTriangle },
  cancelled:   { label: "Cancelled",   color: "#6b7280", icon: XCircle },
};

const TABS = ["all", "pending", "overdue", "completed"] as const;
type Tab = typeof TABS[number];

function isOverdue(record: MaintenanceRecord): boolean {
  if (record.status === "completed" || record.status === "cancelled") return false;
  if (!record.scheduled_date) return false;
  return new Date(record.scheduled_date) < new Date();
}

function isUpcoming(record: MaintenanceRecord): boolean {
  if (!record.scheduled_date) return false;
  const d = new Date(record.scheduled_date);
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return d >= now && d <= in30;
}

export default function AssetMaintenancePage() {
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [assets, setAssets] = useState<AssetBasic[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page_size: "100" };
      if (tab !== "all") params.status = tab;
      const { data } = await api.get("/assets/maintenance", { params });
      setRecords(Array.isArray(data) ? data : (data.items ?? []));
    } catch {
      toast.error("Failed to load maintenance records");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get("/assets/register", { params: { page_size: 200 } })
      .then((r) => setAssets(Array.isArray(r.data) ? r.data : (r.data.items ?? [])))
      .catch(() => {});
  }, []);

  const assetName = (id: string) => {
    const a = assets.find((x) => x.id === id);
    return a ? `${a.asset_code} — ${a.name}` : "Unknown Asset";
  };

  const filtered = records.filter((r) => {
    if (!search) return true;
    const name = assetName(r.asset_id).toLowerCase();
    return name.includes(search.toLowerCase()) || r.maintenance_type.includes(search.toLowerCase());
  });

  const counts = {
    all: records.length,
    pending: records.filter((r) => r.status === "pending" || r.status === "in_progress").length,
    overdue: records.filter(isOverdue).length,
    completed: records.filter((r) => r.status === "completed").length,
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Wrench className="w-6 h-6 text-amber-400" /> Asset Maintenance
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{records.length} maintenance records</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setEditing(null); setShowCreate(true); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)" }}
          >
            <Plus className="w-4 h-4" /> Schedule Maintenance
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-white/[0.03] rounded-xl border border-white/[0.06] w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${
              tab === t
                ? "bg-white/10 text-white"
                : "text-gray-500 hover:text-gray-300"
            }`}
          >
            {t}
            <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${tab === t ? "bg-amber-500/20 text-amber-400" : "bg-white/5 text-gray-600"}`}>
              {counts[t]}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search records…"
          className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-amber-500/50"
        />
      </div>

      {/* Records */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Wrench className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No maintenance records</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((record) => {
            const overdue = isOverdue(record);
            const upcoming = isUpcoming(record);
            const st = STATUS_CONFIG[overdue ? "overdue" : record.status] ?? STATUS_CONFIG.pending;
            const StIcon = st.icon;
            const borderColor = overdue ? "#ef444430" : upcoming ? "#f59e0b30" : "rgba(255,255,255,0.06)";
            const bgColor = overdue ? "#ef444408" : upcoming ? "#f59e0b08" : "rgba(255,255,255,0.02)";

            return (
              <div
                key={record.id}
                className="flex items-start gap-4 p-4 rounded-2xl border transition-colors"
                style={{ background: bgColor, borderColor }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: `${st.color}20` }}
                >
                  <Wrench className="w-5 h-5" style={{ color: st.color }} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-semibold text-white">{assetName(record.asset_id)}</span>
                    <span className="text-xs text-gray-500 capitalize px-2 py-0.5 rounded-full bg-white/5">
                      {record.maintenance_type.replace(/_/g, " ")}
                    </span>
                    {overdue && (
                      <span className="text-xs font-medium text-red-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> OVERDUE
                      </span>
                    )}
                    {upcoming && !overdue && (
                      <span className="text-xs font-medium text-amber-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Upcoming
                      </span>
                    )}
                  </div>
                  {record.description && (
                    <p className="text-xs text-gray-500 mb-1.5">{record.description}</p>
                  )}
                  <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                    {record.scheduled_date && (
                      <span>Scheduled: {new Date(record.scheduled_date).toLocaleDateString()}</span>
                    )}
                    {record.completed_date && (
                      <span>Completed: {new Date(record.completed_date).toLocaleDateString()}</span>
                    )}
                    {record.done_by && <span>By: {record.done_by}</span>}
                    {record.next_maintenance_date && (
                      <span>Next: {new Date(record.next_maintenance_date).toLocaleDateString()}</span>
                    )}
                  </div>
                  {record.findings && (
                    <p className="text-xs text-gray-500 mt-1">Findings: {record.findings}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {record.cost != null && (
                    <span className="text-sm font-semibold text-white">
                      ${record.cost.toLocaleString()}
                    </span>
                  )}
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                    style={{ color: st.color, background: `${st.color}15` }}
                  >
                    <StIcon className="w-3 h-3" /> {st.label}
                  </span>
                  <button
                    onClick={() => { setEditing(record); setShowCreate(true); }}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(showCreate || editing) && (
        <MaintenanceModal
          initial={editing}
          assets={assets}
          onClose={() => { setShowCreate(false); setEditing(null); }}
          onSaved={load}
        />
      )}
    </div>
  );
}

function MaintenanceModal({
  initial,
  assets,
  onClose,
  onSaved,
}: {
  initial: MaintenanceRecord | null;
  assets: AssetBasic[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!initial;
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    asset_id: initial?.asset_id ?? "",
    maintenance_type: initial?.maintenance_type ?? "preventive",
    description: initial?.description ?? "",
    done_by: initial?.done_by ?? "",
    cost: initial?.cost?.toString() ?? "",
    scheduled_date: initial?.scheduled_date ? initial.scheduled_date.split("T")[0] : "",
    next_maintenance_date: initial?.next_maintenance_date ? initial.next_maintenance_date.split("T")[0] : "",
    completed_date: initial?.completed_date ? initial.completed_date.split("T")[0] : "",
    findings: initial?.findings ?? "",
    parts_replaced: initial?.parts_replaced ?? "",
    status: initial?.status ?? "pending",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.asset_id) { toast.error("Select an asset"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        asset_id: form.asset_id,
        maintenance_type: form.maintenance_type,
        status: form.status,
      };
      if (form.description) payload.description = form.description;
      if (form.done_by) payload.done_by = form.done_by;
      if (form.cost) payload.cost = parseFloat(form.cost);
      if (form.scheduled_date) payload.scheduled_date = new Date(form.scheduled_date).toISOString();
      if (form.next_maintenance_date) payload.next_maintenance_date = new Date(form.next_maintenance_date).toISOString();
      if (form.completed_date) payload.completed_date = new Date(form.completed_date).toISOString();
      if (form.findings) payload.findings = form.findings;
      if (form.parts_replaced) payload.parts_replaced = form.parts_replaced;

      if (initial) {
        await api.put(`/assets/maintenance/${initial.id}`, payload);
        toast.success("Updated");
      } else {
        await api.post("/assets/maintenance", payload);
        toast.success("Maintenance scheduled");
      }
      onSaved();
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-amber-500/60 transition-all";
  const SEL = "w-full bg-[#0f1117] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-amber-500/60";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div
        className="w-full max-w-lg rounded-2xl border border-white/[0.08] p-6 overflow-y-auto"
        style={{ background: "#13141f", maxHeight: "90vh" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">
            {isEdit ? "Update Maintenance" : "Schedule Maintenance"}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LBL}>Asset *</label>
            <select value={form.asset_id} onChange={(e) => set("asset_id", e.target.value)} className={SEL} required>
              <option value="">— Select Asset —</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.asset_code} — {a.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Maintenance Type</label>
              <select value={form.maintenance_type} onChange={(e) => set("maintenance_type", e.target.value)} className={SEL}>
                {["preventive","corrective","predictive","inspection","calibration","cleaning","repair","other"].map((t) => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={(e) => set("status", e.target.value)} className={SEL}>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LBL}>Description</label>
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} className={INP} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Done By</label>
              <input value={form.done_by} onChange={(e) => set("done_by", e.target.value)} placeholder="Technician name" className={INP} />
            </div>
            <div>
              <label className={LBL}>Cost</label>
              <input type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set("cost", e.target.value)} placeholder="0.00" className={INP} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Scheduled Date</label>
              <input type="date" value={form.scheduled_date} onChange={(e) => set("scheduled_date", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Next Maintenance Date</label>
              <input type="date" value={form.next_maintenance_date} onChange={(e) => set("next_maintenance_date", e.target.value)} className={INP} />
            </div>
          </div>

          {isEdit && (
            <>
              <div>
                <label className={LBL}>Completed Date</label>
                <input type="date" value={form.completed_date} onChange={(e) => set("completed_date", e.target.value)} className={INP} />
              </div>
              <div>
                <label className={LBL}>Findings</label>
                <textarea value={form.findings} onChange={(e) => set("findings", e.target.value)} rows={2} className={INP} placeholder="What was found during maintenance" />
              </div>
              <div>
                <label className={LBL}>Parts Replaced</label>
                <textarea value={form.parts_replaced} onChange={(e) => set("parts_replaced", e.target.value)} rows={2} className={INP} placeholder="List parts replaced" />
              </div>
            </>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)" }}
            >
              {loading ? "Saving…" : isEdit ? "Update" : "Schedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
