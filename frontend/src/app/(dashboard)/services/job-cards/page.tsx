"use client";

import { useState, useEffect, useCallback } from "react";
import { api, getErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Briefcase, Plus, RefreshCw, Search, Pencil, Trash2, Star,
  X, PlusCircle,
} from "lucide-react";

interface JobItem {
  item_type: "part" | "labour" | "other";
  name: string;
  qty: number;
  unit_price: number;
}

interface JobCard {
  id: string;
  job_no: string;
  customer_name: string;
  customer_phone?: string;
  title: string;
  problem_description?: string;
  equipment_name?: string;
  equipment_serial?: string;
  equipment_model?: string;
  priority: "urgent" | "high" | "medium" | "low";
  status: "open" | "assigned" | "in_progress" | "pending_parts" | "completed" | "billed" | "cancelled";
  assigned_to?: string;
  reported_date?: string;
  scheduled_date?: string;
  total_amount?: number;
  contract_id?: string;
  is_billable?: boolean;
  diagnosis?: string;
  resolution?: string;
  items?: JobItem[];
  customer_rating?: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  open:          { label: "Open",          color: "#3b82f6" },
  assigned:      { label: "Assigned",      color: "#6366f1" },
  in_progress:   { label: "In Progress",   color: "#8b5cf6" },
  pending_parts: { label: "Pending Parts", color: "#f59e0b" },
  completed:     { label: "Completed",     color: "#10b981" },
  billed:        { label: "Billed",        color: "#059669" },
  cancelled:     { label: "Cancelled",     color: "#6b7280" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  urgent: { label: "Urgent", color: "#ef4444" },
  high:   { label: "High",   color: "#f97316" },
  medium: { label: "Medium", color: "#f59e0b" },
  low:    { label: "Low",    color: "#3b82f6" },
};

export default function JobCardsPage() {
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<JobCard | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page_size: "50" };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const { data } = await api.get("/services/job-cards", { params });
      setJobs(Array.isArray(data) ? data : (data.items ?? []));
      setTotal(data.total ?? 0);
    } catch {
      toast.error("Failed to load job cards");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string, jobNo: string) => {
    if (!confirm(`Delete job card ${jobNo}?`)) return;
    try {
      await api.delete(`/services/job-cards/${id}`);
      toast.success("Job card deleted");
      load();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const fmt = (n?: number) => n != null ? `$${n.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-violet-400" /> Job Cards
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} job cards</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setEditing(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #8b5cf6, #7c3aed)" }}
          >
            <Plus className="w-4 h-4" /> New Job Card
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs…"
            className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-violet-500/50"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Priorities</option>
          {Object.entries(PRIORITY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-16">
          <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No job cards found</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.07] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                  {["Job No", "Customer", "Title", "Equipment", "Status", "Priority", "Assigned To", "Date", "Amount", ""].map((h) => (
                    <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {jobs.map((job) => {
                  const st = STATUS_CONFIG[job.status] ?? STATUS_CONFIG.open;
                  const pr = PRIORITY_CONFIG[job.priority] ?? PRIORITY_CONFIG.medium;
                  return (
                    <tr key={job.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-4 py-3 text-xs font-mono text-violet-400 whitespace-nowrap">{job.job_no}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-sm font-medium text-white">{job.customer_name}</p>
                        {job.customer_phone && <p className="text-xs text-gray-500">{job.customer_phone}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-200 max-w-[200px] truncate">{job.title}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-400">{job.equipment_name ?? "—"}</p>
                        {job.equipment_serial && <p className="text-xs text-gray-600">{job.equipment_serial}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ color: st.color, background: `${st.color}20` }}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ color: pr.color, background: `${pr.color}20` }}>
                          {pr.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400">{job.assigned_to ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap">
                        {job.reported_date ? new Date(job.reported_date).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-white whitespace-nowrap">{fmt(job.total_amount)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => { setEditing(job); setShowModal(true); }} className="p-1.5 rounded-lg text-gray-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(job.id, job.job_no)} className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {showModal && (
        <JobCardModal
          initial={editing}
          onClose={() => { setShowModal(false); setEditing(null); }}
          onSaved={load}
        />
      )}
    </div>
  );
}

function JobCardModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: JobCard | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!initial;
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    customer_name: initial?.customer_name ?? "",
    customer_phone: initial?.customer_phone ?? "",
    title: initial?.title ?? "",
    problem_description: initial?.problem_description ?? "",
    equipment_name: initial?.equipment_name ?? "",
    equipment_serial: initial?.equipment_serial ?? "",
    equipment_model: initial?.equipment_model ?? "",
    priority: initial?.priority ?? "medium",
    status: initial?.status ?? "open",
    assigned_to: initial?.assigned_to ?? "",
    scheduled_date: initial?.scheduled_date ? initial.scheduled_date.split("T")[0] : "",
    is_billable: initial?.is_billable ?? true,
    contract_id: initial?.contract_id ?? "",
    diagnosis: initial?.diagnosis ?? "",
    resolution: initial?.resolution ?? "",
    customer_rating: initial?.customer_rating?.toString() ?? "",
  });
  const [items, setItems] = useState<JobItem[]>(initial?.items ?? []);
  const set = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const addItem = () => setItems((prev) => [...prev, { item_type: "part", name: "", qty: 1, unit_price: 0 }]);
  const removeItem = (i: number) => setItems((prev) => prev.filter((_, idx) => idx !== i));
  const updateItem = (i: number, k: keyof JobItem, v: string | number) =>
    setItems((prev) => prev.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

  const totalAmount = items.reduce((sum, i) => sum + (i.qty * i.unit_price), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim()) { toast.error("Customer name required"); return; }
    if (!form.title.trim()) { toast.error("Title required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        customer_name: form.customer_name.trim(),
        title: form.title.trim(),
        priority: form.priority,
        status: form.status,
        is_billable: form.is_billable,
      };
      if (form.customer_phone) payload.customer_phone = form.customer_phone;
      if (form.problem_description) payload.problem_description = form.problem_description;
      if (form.equipment_name) payload.equipment_name = form.equipment_name;
      if (form.equipment_serial) payload.equipment_serial = form.equipment_serial;
      if (form.equipment_model) payload.equipment_model = form.equipment_model;
      if (form.assigned_to) payload.assigned_to = form.assigned_to;
      if (form.scheduled_date) payload.scheduled_date = new Date(form.scheduled_date).toISOString();
      if (form.contract_id) payload.contract_id = form.contract_id;
      if (form.diagnosis) payload.diagnosis = form.diagnosis;
      if (form.resolution) payload.resolution = form.resolution;
      if (form.customer_rating) payload.customer_rating = parseInt(form.customer_rating);
      if (items.length > 0) payload.items = items;

      if (initial) {
        await api.put(`/services/job-cards/${initial.id}`, payload);
        toast.success("Job card updated");
      } else {
        await api.post("/services/job-cards", payload);
        toast.success("Job card created");
      }
      onSaved();
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 transition-all";
  const SEL = "w-full bg-[#0f1117] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/60";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/[0.08] p-6 overflow-y-auto"
        style={{ background: "#13141f", maxHeight: "92vh" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{isEdit ? "Edit Job Card" : "New Job Card"}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer */}
          <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] space-y-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Customer</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LBL}>Customer Name *</label>
                <input value={form.customer_name} onChange={(e) => set("customer_name", e.target.value)} placeholder="John Doe" className={INP} required />
              </div>
              <div>
                <label className={LBL}>Phone</label>
                <input value={form.customer_phone} onChange={(e) => set("customer_phone", e.target.value)} placeholder="+1 234 567 8900" className={INP} />
              </div>
            </div>
          </div>

          {/* Job Info */}
          <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] space-y-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Job Details</p>
            <div>
              <label className={LBL}>Title *</label>
              <input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="AC Unit not cooling" className={INP} required />
            </div>
            <div>
              <label className={LBL}>Problem Description</label>
              <textarea value={form.problem_description} onChange={(e) => set("problem_description", e.target.value)} rows={2} className={INP} placeholder="Describe the problem in detail" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LBL}>Priority</label>
                <select value={form.priority} onChange={(e) => set("priority", e.target.value)} className={SEL}>
                  {Object.entries(PRIORITY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div>
                <label className={LBL}>Status</label>
                <select value={form.status} onChange={(e) => set("status", e.target.value)} className={SEL}>
                  {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LBL}>Assigned To</label>
                <input value={form.assigned_to} onChange={(e) => set("assigned_to", e.target.value)} placeholder="Technician name" className={INP} />
              </div>
              <div>
                <label className={LBL}>Scheduled Date</label>
                <input type="date" value={form.scheduled_date} onChange={(e) => set("scheduled_date", e.target.value)} className={INP} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="billable"
                checked={form.is_billable}
                onChange={(e) => set("is_billable", e.target.checked)}
                className="w-4 h-4 rounded accent-violet-500"
              />
              <label htmlFor="billable" className="text-sm text-gray-300 cursor-pointer">Billable Job</label>
            </div>
          </div>

          {/* Equipment */}
          <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] space-y-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Equipment</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={LBL}>Equipment Name</label>
                <input value={form.equipment_name} onChange={(e) => set("equipment_name", e.target.value)} placeholder="AC Unit" className={INP} />
              </div>
              <div>
                <label className={LBL}>Serial Number</label>
                <input value={form.equipment_serial} onChange={(e) => set("equipment_serial", e.target.value)} className={INP} />
              </div>
              <div>
                <label className={LBL}>Model</label>
                <input value={form.equipment_model} onChange={(e) => set("equipment_model", e.target.value)} className={INP} />
              </div>
            </div>
          </div>

          {/* Edit-only fields */}
          {isEdit && (
            <>
              <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] space-y-3">
                <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Technical</p>
                <div>
                  <label className={LBL}>Diagnosis</label>
                  <textarea value={form.diagnosis} onChange={(e) => set("diagnosis", e.target.value)} rows={2} className={INP} placeholder="Technical diagnosis" />
                </div>
                <div>
                  <label className={LBL}>Resolution</label>
                  <textarea value={form.resolution} onChange={(e) => set("resolution", e.target.value)} rows={2} className={INP} placeholder="Resolution steps taken" />
                </div>
              </div>

              {/* Items */}
              <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">Parts & Labour</p>
                  <button type="button" onClick={addItem} className="flex items-center gap-1.5 text-xs text-violet-400 hover:text-violet-300 transition-colors">
                    <PlusCircle className="w-3.5 h-3.5" /> Add Line
                  </button>
                </div>
                <div className="space-y-2">
                  {items.map((item, i) => (
                    <div key={i} className="flex gap-2 items-center">
                      <select
                        value={item.item_type}
                        onChange={(e) => updateItem(i, "item_type", e.target.value)}
                        className="bg-[#0f1117] border border-white/[0.08] text-gray-300 rounded-lg px-2 py-2 text-xs focus:outline-none w-24"
                      >
                        <option value="part">Part</option>
                        <option value="labour">Labour</option>
                        <option value="other">Other</option>
                      </select>
                      <input
                        value={item.name}
                        onChange={(e) => updateItem(i, "name", e.target.value)}
                        placeholder="Description"
                        className="flex-1 bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-lg px-3 py-2 text-xs focus:outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.qty}
                        onChange={(e) => updateItem(i, "qty", parseFloat(e.target.value) || 0)}
                        className="w-16 bg-white/[0.04] border border-white/[0.08] text-white rounded-lg px-2 py-2 text-xs focus:outline-none text-center"
                        placeholder="Qty"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) => updateItem(i, "unit_price", parseFloat(e.target.value) || 0)}
                        className="w-24 bg-white/[0.04] border border-white/[0.08] text-white rounded-lg px-2 py-2 text-xs focus:outline-none text-right"
                        placeholder="Unit Price"
                      />
                      <span className="text-xs text-gray-400 w-20 text-right">
                        ${(item.qty * item.unit_price).toFixed(2)}
                      </span>
                      <button type="button" onClick={() => removeItem(i)} className="text-gray-600 hover:text-red-400 transition-colors">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                {items.length > 0 && (
                  <div className="flex justify-end pt-2 border-t border-white/[0.05]">
                    <span className="text-sm font-semibold text-white">Total: ${totalAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Rating */}
              <div>
                <label className={LBL}>Customer Rating (1–5)</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set("customer_rating", s.toString())}
                      className="transition-transform hover:scale-110"
                    >
                      <Star
                        className="w-7 h-7"
                        style={{ color: s <= parseInt(form.customer_rating || "0") ? "#f59e0b" : "#374151" }}
                        fill={s <= parseInt(form.customer_rating || "0") ? "#f59e0b" : "none"}
                      />
                    </button>
                  ))}
                  {form.customer_rating && (
                    <button type="button" onClick={() => set("customer_rating", "")} className="text-xs text-gray-500 hover:text-gray-400 ml-2">Clear</button>
                  )}
                </div>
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
              style={{ background: "linear-gradient(135deg, #8b5cf6, #7c3aed)" }}
            >
              {loading ? "Saving…" : isEdit ? "Update Job Card" : "Create Job Card"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
