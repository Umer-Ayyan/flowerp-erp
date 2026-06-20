"use client";

import { useState, useEffect, useCallback } from "react";
import { api, getErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Package, Plus, RefreshCw, Search, Pencil, Trash2,
  ShieldCheck, ShieldAlert, Shield,
} from "lucide-react";

interface Asset {
  id: string;
  asset_code: string;
  name: string;
  description?: string;
  category_id?: string;
  category_name?: string;
  status: "active" | "maintenance" | "idle" | "disposed" | "sold";
  purchase_date?: string;
  purchase_price?: number;
  current_value?: number;
  location?: string;
  department?: string;
  supplier?: string;
  invoice_no?: string;
  serial_number?: string;
  model_number?: string;
  brand?: string;
  warranty_expiry?: string;
  notes?: string;
}

interface Category {
  id: string;
  name: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active:      { label: "Active",      color: "#10b981" },
  maintenance: { label: "Maintenance", color: "#f59e0b" },
  idle:        { label: "Idle",        color: "#3b82f6" },
  disposed:    { label: "Disposed",    color: "#ef4444" },
  sold:        { label: "Sold",        color: "#6b7280" },
};

function warrantyStatus(expiry?: string): "active" | "expired" | "none" {
  if (!expiry) return "none";
  return new Date(expiry) > new Date() ? "active" : "expired";
}

export default function AssetRegisterPage() {
  const [items, setItems] = useState<Asset[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page_size: "50" };
      if (search) params.search = search;
      if (catFilter) params.category_id = catFilter;
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get("/assets/register", { params });
      setItems(Array.isArray(data) ? data : (data.items ?? []));
      setTotal(data.total ?? 0);
    } catch {
      toast.error("Failed to load assets");
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get("/assets/categories", { params: { page_size: 100 } })
      .then((r) => setCategories(Array.isArray(r.data) ? r.data : (r.data.items ?? [])))
      .catch(() => {});
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete asset "${name}"?`)) return;
    try {
      await api.delete(`/assets/register/${id}`);
      toast.success("Asset deleted");
      load();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const fmt = (n?: number) => n != null ? `$${n.toLocaleString(undefined, { minimumFractionDigits: 0 })}` : "—";

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Package className="w-6 h-6 text-indigo-400" /> Asset Register
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} assets</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setEditing(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)" }}
          >
            <Plus className="w-4 h-4" /> Add Asset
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
            placeholder="Search assets…"
            className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500/50"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
        >
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No assets found</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.07] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                  {["Code", "Asset Name", "Category", "Status", "Purchase Price", "Current Value", "Location", "Dept", "Warranty", ""].map((h) => (
                    <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {items.map((a) => {
                  const st = STATUS_CONFIG[a.status] ?? STATUS_CONFIG.active;
                  const ws = warrantyStatus(a.warranty_expiry);
                  return (
                    <tr key={a.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-4 py-3 text-xs font-mono text-indigo-400 whitespace-nowrap">{a.asset_code}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-sm font-medium text-white">{a.name}</p>
                        {a.brand && <p className="text-xs text-gray-500">{a.brand}</p>}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400 whitespace-nowrap">{a.category_name ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                          style={{ color: st.color, background: `${st.color}20` }}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">{fmt(a.purchase_price)}</td>
                      <td className="px-4 py-3 text-sm text-white font-medium whitespace-nowrap">{fmt(a.current_value)}</td>
                      <td className="px-4 py-3 text-sm text-gray-400">{a.location ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-gray-400">{a.department ?? "—"}</td>
                      <td className="px-4 py-3">
                        {ws === "active" && (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                            <ShieldCheck className="w-3.5 h-3.5" /> Active
                          </span>
                        )}
                        {ws === "expired" && (
                          <span className="inline-flex items-center gap-1 text-xs text-red-400">
                            <ShieldAlert className="w-3.5 h-3.5" /> Expired
                          </span>
                        )}
                        {ws === "none" && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                            <Shield className="w-3.5 h-3.5" /> None
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => { setEditing(a); setShowModal(true); }}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(a.id, a.name)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                          >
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
        <AssetModal
          initial={editing}
          categories={categories}
          onClose={() => { setShowModal(false); setEditing(null); }}
          onSaved={load}
        />
      )}
    </div>
  );
}

function AssetModal({
  initial,
  categories,
  onClose,
  onSaved,
}: {
  initial: Asset | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    asset_code: initial?.asset_code ?? "",
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    category_id: initial?.category_id ?? "",
    purchase_date: initial?.purchase_date ? initial.purchase_date.split("T")[0] : "",
    purchase_price: initial?.purchase_price?.toString() ?? "",
    supplier: initial?.supplier ?? "",
    invoice_no: initial?.invoice_no ?? "",
    location: initial?.location ?? "",
    department: initial?.department ?? "",
    serial_number: initial?.serial_number ?? "",
    model_number: initial?.model_number ?? "",
    brand: initial?.brand ?? "",
    warranty_expiry: initial?.warranty_expiry ? initial.warranty_expiry.split("T")[0] : "",
    status: initial?.status ?? "active",
    notes: initial?.notes ?? "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        status: form.status,
      };
      if (form.asset_code) payload.asset_code = form.asset_code;
      if (form.description) payload.description = form.description;
      if (form.category_id) payload.category_id = form.category_id;
      if (form.purchase_date) payload.purchase_date = new Date(form.purchase_date).toISOString();
      if (form.purchase_price) payload.purchase_price = parseFloat(form.purchase_price);
      if (form.supplier) payload.supplier = form.supplier;
      if (form.invoice_no) payload.invoice_no = form.invoice_no;
      if (form.location) payload.location = form.location;
      if (form.department) payload.department = form.department;
      if (form.serial_number) payload.serial_number = form.serial_number;
      if (form.model_number) payload.model_number = form.model_number;
      if (form.brand) payload.brand = form.brand;
      if (form.warranty_expiry) payload.warranty_expiry = new Date(form.warranty_expiry).toISOString();
      if (form.notes) payload.notes = form.notes;

      if (initial) {
        await api.put(`/assets/register/${initial.id}`, payload);
        toast.success("Asset updated");
      } else {
        await api.post("/assets/register", payload);
        toast.success("Asset created");
      }
      onSaved();
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 transition-all";
  const SEL = "w-full bg-[#0f1117] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/[0.08] p-6 overflow-y-auto"
        style={{ background: "#13141f", maxHeight: "90vh" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Asset" : "Add Asset"}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Asset Code <span className="text-gray-600 normal-case">(auto if blank)</span></label>
              <input value={form.asset_code} onChange={(e) => set("asset_code", e.target.value)} placeholder="AST-0001" className={INP} />
            </div>
            <div>
              <label className={LBL}>Status</label>
              <select value={form.status} onChange={(e) => set("status", e.target.value)} className={SEL}>
                {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={LBL}>Asset Name *</label>
            <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Dell Laptop XPS 15" className={INP} required />
          </div>
          <div>
            <label className={LBL}>Description</label>
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} className={INP} />
          </div>
          <div>
            <label className={LBL}>Category</label>
            <select value={form.category_id} onChange={(e) => set("category_id", e.target.value)} className={SEL}>
              <option value="">— Select Category —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Purchase Date</label>
              <input type="date" value={form.purchase_date} onChange={(e) => set("purchase_date", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Purchase Price</label>
              <input type="number" min="0" step="0.01" value={form.purchase_price} onChange={(e) => set("purchase_price", e.target.value)} placeholder="0.00" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Supplier</label>
              <input value={form.supplier} onChange={(e) => set("supplier", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Invoice No</label>
              <input value={form.invoice_no} onChange={(e) => set("invoice_no", e.target.value)} className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Location</label>
              <input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Office Floor 2" className={INP} />
            </div>
            <div>
              <label className={LBL}>Department</label>
              <input value={form.department} onChange={(e) => set("department", e.target.value)} placeholder="IT" className={INP} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Serial Number</label>
              <input value={form.serial_number} onChange={(e) => set("serial_number", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Model Number</label>
              <input value={form.model_number} onChange={(e) => set("model_number", e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>Brand</label>
              <input value={form.brand} onChange={(e) => set("brand", e.target.value)} className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Warranty Expiry Date</label>
            <input type="date" value={form.warranty_expiry} onChange={(e) => set("warranty_expiry", e.target.value)} className={INP} />
          </div>
          <div>
            <label className={LBL}>Notes</label>
            <textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className={INP} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)" }}
            >
              {loading ? "Saving…" : initial ? "Update Asset" : "Create Asset"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
