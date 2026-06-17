"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import {
  Briefcase, ArrowLeft, Edit3, Save, X, TrendingUp, DollarSign,
  Ship, FileText, MapPin, ArrowRight, User, Building2, Calendar,
  Anchor, Package, Trash2
} from "lucide-react";

interface Job {
  id: string;
  job_no: string;
  job_type: string;
  mode?: string;
  status: string;
  customer_name?: string;
  shipper_name?: string;
  consignee_name?: string;
  agent_name?: string;
  carrier?: string;
  origin_port?: string;
  destination_port?: string;
  etd?: string;
  eta?: string;
  incoterms?: string;
  shipment_ref?: string;
  declaration_no?: string;
  quotation_ref?: string;
  selling_total?: number;
  buying_total?: number;
  profit?: number;
  currency?: string;
  charges?: { description: string; sell: number; buy: number; currency: string }[];
  notes?: string;
  assigned_to?: string;
  created_at: string;
  updated_at?: string;
}

const STATUS_CFG: Record<string, { label: string; color: string; next?: string }> = {
  draft:       { label: "Draft",       color: "#6b7280", next: "confirmed" },
  confirmed:   { label: "Confirmed",   color: "#3b82f6", next: "in_progress" },
  in_progress: { label: "In Progress", color: "#f97316", next: "at_customs" },
  at_customs:  { label: "At Customs",  color: "#eab308", next: "completed" },
  completed:   { label: "Completed",   color: "#10b981" },
  cancelled:   { label: "Cancelled",   color: "#ef4444" },
};
const TYPE_CFG: Record<string, { label: string; color: string }> = {
  import:  { label: "Import",  color: "#3b82f6" },
  export:  { label: "Export",  color: "#10b981" },
  transit: { label: "Transit", color: "#f97316" },
  local:   { label: "Local",   color: "#8b5cf6" },
};

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Job>>({});

  const loadJob = useCallback(async () => {
    try {
      const { data } = await api.get(`/jobs/${id}`);
      setJob(data);
      setEditForm(data);
    } catch { toast.error("Failed to load job"); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { loadJob(); }, [loadJob]);

  const saveJob = async () => {
    setSaving(true);
    try {
      const payload = { ...editForm };
      if (payload.charges && payload.charges.length > 0) {
        payload.selling_total = payload.charges.reduce((a, c) => a + (Number(c.sell) || 0), 0);
        payload.buying_total  = payload.charges.reduce((a, c) => a + (Number(c.buy)  || 0), 0);
      }
      const { data } = await api.put(`/jobs/${id}`, payload);
      setJob(data); setEditForm(data);
      setEditing(false);
      toast.success("Job updated");
    } catch { toast.error("Failed to save"); }
    finally { setSaving(false); }
  };

  const advanceStatus = async () => {
    if (!job) return;
    const next = STATUS_CFG[job.status]?.next;
    if (!next) return;
    try {
      const { data } = await api.patch(`/jobs/${id}`, { status: next });
      setJob(data); setEditForm(data);
      toast.success(`Status → ${STATUS_CFG[next].label}`);
    } catch { toast.error("Failed to update status"); }
  };

  const deleteJob = async () => {
    if (!confirm("Delete this job? This cannot be undone.")) return;
    try {
      await api.delete(`/jobs/${id}`);
      toast.success("Job deleted");
      router.push("/jobs");
    } catch { toast.error("Failed to delete"); }
  };

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!job) return <div className="p-6 text-gray-500">Job not found</div>;

  const st  = STATUS_CFG[job.status] ?? STATUS_CFG.draft;
  const tp  = TYPE_CFG[job.job_type] ?? TYPE_CFG.import;
  const profit = job.profit ?? 0;
  const profitPositive = profit >= 0;
  const ef = (k: keyof Job, v: unknown) => setEditForm(p => ({ ...p, [k]: v }));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/jobs">
            <button className="p-2 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
              <ArrowLeft className="w-4 h-4" />
            </button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white">{job.job_no}</h1>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ color: tp.color, background: `${tp.color}20` }}>{tp.label}</span>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ color: st.color, background: `${st.color}15` }}>{st.label}</span>
            </div>
            <p className="text-gray-500 text-sm mt-0.5">
              {job.mode && <span className="capitalize">{job.mode} · </span>}
              Created {new Date(job.created_at).toLocaleDateString()}
              {job.assigned_to && ` · ${job.assigned_to}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {STATUS_CFG[job.status]?.next && (
            <motion.button onClick={advanceStatus} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ background: `${STATUS_CFG[STATUS_CFG[job.status].next!].color}30`, border: `1px solid ${STATUS_CFG[STATUS_CFG[job.status].next!].color}50`, color: STATUS_CFG[STATUS_CFG[job.status].next!].color }}>
              → {STATUS_CFG[STATUS_CFG[job.status].next!].label}
            </motion.button>
          )}
          {editing ? (
            <>
              <motion.button onClick={saveJob} disabled={saving} whileHover={{ scale: 1.02 }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                <Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save"}
              </motion.button>
              <button onClick={() => { setEditing(false); setEditForm(job); }}
                className="p-2 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/[0.08] text-sm text-gray-400 hover:text-white">
                <Edit3 className="w-3.5 h-3.5" /> Edit
              </button>
              <button onClick={deleteJob}
                className="p-2 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10">
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Financials KPI */}
        <div className="rounded-2xl border border-white/[0.07] p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
          <p className="text-xs text-gray-500 flex items-center gap-1"><TrendingUp className="w-3 h-3" /> Revenue</p>
          <p className="text-2xl font-bold text-white mt-1">${(job.selling_total ?? 0).toLocaleString()}</p>
          <p className="text-xs text-gray-600 mt-0.5">{job.currency ?? "USD"}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] p-4" style={{ background: "rgba(255,255,255,0.02)" }}>
          <p className="text-xs text-gray-500 flex items-center gap-1"><DollarSign className="w-3 h-3" /> Cost</p>
          <p className="text-2xl font-bold text-white mt-1">${(job.buying_total ?? 0).toLocaleString()}</p>
          <p className="text-xs text-gray-600 mt-0.5">Total buying</p>
        </div>
        <div className={`rounded-2xl border p-4 ${profitPositive ? "border-emerald-500/20" : "border-red-500/20"}`}
          style={{ background: profitPositive ? "#10b98108" : "#ef444408" }}>
          <p className="text-xs text-gray-500">Profit</p>
          <p className={`text-2xl font-bold mt-1 ${profitPositive ? "text-emerald-400" : "text-red-400"}`}>
            {profitPositive ? "+" : ""}${profit.toLocaleString()}
          </p>
          {job.selling_total ? (
            <p className="text-xs text-gray-600 mt-0.5">
              {((profit / job.selling_total) * 100).toFixed(1)}% margin
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Left column */}
        <div className="space-y-4">
          {/* Parties */}
          <Card title="Parties" icon={<User className="w-4 h-4" />}>
            {editing ? (
              <div className="space-y-3">
                <EF label="Customer" value={editForm.customer_name} onChange={v => ef("customer_name", v)} />
                <EF label="Shipper" value={editForm.shipper_name} onChange={v => ef("shipper_name", v)} />
                <EF label="Consignee" value={editForm.consignee_name} onChange={v => ef("consignee_name", v)} />
                <EF label="Agent" value={editForm.agent_name} onChange={v => ef("agent_name", v)} />
                <EF label="Carrier" value={editForm.carrier} onChange={v => ef("carrier", v)} />
                <EF label="Assigned To" value={editForm.assigned_to} onChange={v => ef("assigned_to", v)} />
              </div>
            ) : (
              <div className="space-y-2.5">
                <InfoRow label="Customer"  value={job.customer_name} />
                <InfoRow label="Shipper"   value={job.shipper_name} />
                <InfoRow label="Consignee" value={job.consignee_name} />
                <InfoRow label="Agent"     value={job.agent_name} />
                <InfoRow label="Carrier"   value={job.carrier} />
                <InfoRow label="Handler"   value={job.assigned_to} />
              </div>
            )}
          </Card>

          {/* References */}
          <Card title="References" icon={<FileText className="w-4 h-4" />}>
            {editing ? (
              <div className="space-y-3">
                <EF label="BL / AWB" value={editForm.shipment_ref} onChange={v => ef("shipment_ref", v)} />
                <EF label="Declaration No" value={editForm.declaration_no} onChange={v => ef("declaration_no", v)} />
                <EF label="Quotation Ref" value={editForm.quotation_ref} onChange={v => ef("quotation_ref", v)} />
                <EF label="Incoterms" value={editForm.incoterms} onChange={v => ef("incoterms", v)} />
              </div>
            ) : (
              <div className="space-y-2.5">
                <InfoRow label="BL / AWB"   value={job.shipment_ref} />
                <InfoRow label="Declaration" value={job.declaration_no} />
                <InfoRow label="Quote Ref"   value={job.quotation_ref} />
                <InfoRow label="Incoterms"   value={job.incoterms} />
              </div>
            )}
          </Card>

          {/* Notes */}
          {(job.notes || editing) && (
            <Card title="Notes" icon={<FileText className="w-4 h-4" />}>
              {editing ? (
                <textarea value={editForm.notes ?? ""} onChange={e => ef("notes", e.target.value)}
                  rows={3} className={`${INP} w-full`} placeholder="Internal notes..." />
              ) : (
                <p className="text-sm text-gray-300 whitespace-pre-wrap">{job.notes}</p>
              )}
            </Card>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Route */}
          <Card title="Route & Schedule" icon={<Ship className="w-4 h-4" />}>
            {editing ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <EF label="Origin Port" value={editForm.origin_port} onChange={v => ef("origin_port", v)} />
                  <EF label="Destination Port" value={editForm.destination_port} onChange={v => ef("destination_port", v)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <EF label="ETD" value={editForm.etd?.split("T")[0]} onChange={v => ef("etd", v)} type="date" />
                  <EF label="ETA" value={editForm.eta?.split("T")[0]} onChange={v => ef("eta", v)} type="date" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-gray-500">Mode</label>
                    <select value={editForm.mode ?? ""} onChange={e => ef("mode", e.target.value)} className={SEL}>
                      <option value="sea">Sea</option>
                      <option value="air">Air</option>
                      <option value="land">Land</option>
                      <option value="multimodal">Multimodal</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-gray-500">Status</label>
                    <select value={editForm.status ?? ""} onChange={e => ef("status", e.target.value)} className={SEL}>
                      {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="text-center">
                    <p className="text-sm font-bold text-white">{job.origin_port || "—"}</p>
                    <p className="text-xs text-gray-600">Origin</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-600 flex-1" />
                  <div className="text-center">
                    <p className="text-sm font-bold text-white">{job.destination_port || "—"}</p>
                    <p className="text-xs text-gray-600">Destination</p>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <InfoRow label="Mode"      value={job.mode ? <span className="capitalize">{job.mode}</span> : undefined} />
                  <InfoRow label="ETD"       value={job.etd ? new Date(job.etd).toLocaleDateString() : undefined} />
                  <InfoRow label="ETA"       value={job.eta ? new Date(job.eta).toLocaleDateString() : undefined} />
                  <InfoRow label="Incoterms" value={job.incoterms} />
                </div>
              </>
            )}
          </Card>

          {/* Charge Lines */}
          <Card title="Charge Lines" icon={<DollarSign className="w-4 h-4" />}>
            {(job.charges && job.charges.length > 0) ? (
              <div className="space-y-1">
                <div className="grid grid-cols-12 gap-2 text-xs text-gray-500 pb-1 border-b border-white/[0.06]">
                  <span className="col-span-6">Description</span>
                  <span className="col-span-2 text-right">Sell</span>
                  <span className="col-span-2 text-right">Buy</span>
                  <span className="col-span-2 text-right">Profit</span>
                </div>
                {job.charges.map((c, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 text-xs py-1">
                    <span className="col-span-6 text-gray-300">{c.description}</span>
                    <span className="col-span-2 text-right text-white">{c.sell.toLocaleString()}</span>
                    <span className="col-span-2 text-right text-gray-500">{c.buy.toLocaleString()}</span>
                    <span className={`col-span-2 text-right font-semibold ${c.sell - c.buy >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {(c.sell - c.buy).toLocaleString()}
                    </span>
                  </div>
                ))}
                <div className="grid grid-cols-12 gap-2 text-xs pt-1 border-t border-white/[0.06] font-semibold">
                  <span className="col-span-6 text-gray-400">Total</span>
                  <span className="col-span-2 text-right text-white">{(job.selling_total ?? 0).toLocaleString()}</span>
                  <span className="col-span-2 text-right text-gray-500">{(job.buying_total ?? 0).toLocaleString()}</span>
                  <span className={`col-span-2 text-right ${profitPositive ? "text-emerald-400" : "text-red-400"}`}>{profit.toLocaleString()}</span>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <Package className="w-8 h-8 mx-auto mb-2 opacity-20 text-gray-500" />
                <p className="text-xs text-gray-600">No charge lines. Edit job to add.</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] p-5 space-y-4" style={{ background: "rgba(255,255,255,0.02)" }}>
      <h3 className="text-sm font-semibold text-gray-400 flex items-center gap-2">{icon} {title}</h3>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-gray-600">{label}</span>
      <span className="text-sm text-gray-300">{value || "—"}</span>
    </div>
  );
}

function EF({ label, value, onChange, type = "text" }: { label: string; value?: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-gray-500">{label}</label>
      <input type={type} value={value ?? ""} onChange={e => onChange(e.target.value)} className={`${INP} w-full`} />
    </div>
  );
}

const INP = "bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-violet-500/50";
const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none";
