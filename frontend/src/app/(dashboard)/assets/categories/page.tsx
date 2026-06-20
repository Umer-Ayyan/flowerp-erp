"use client";

import { useState, useEffect, useCallback } from "react";
import { api, getErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";
import { Tag, Plus, RefreshCw, Pencil, Trash2 } from "lucide-react";

interface Category {
  id: string;
  name: string;
  description?: string;
  depreciation_method: "straight_line" | "reducing_balance" | "none";
  useful_life_years?: number;
  salvage_percent?: number;
  depreciation_rate?: number;
  asset_count?: number;
}

const DEP_METHOD_LABELS: Record<string, string> = {
  straight_line: "Straight Line",
  reducing_balance: "Reducing Balance",
  none: "None",
};
const DEP_METHOD_COLORS: Record<string, string> = {
  straight_line: "#6366f1",
  reducing_balance: "#10b981",
  none: "#6b7280",
};

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/assets/categories", { params: { page_size: 100 } });
      setItems(Array.isArray(data) ? data : (data.items ?? []));
    } catch {
      toast.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this category? Assets in it will be unaffected.")) return;
    setDeleting(id);
    try {
      await api.delete(`/assets/categories/${id}`);
      toast.success("Category deleted");
      load();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Tag className="w-6 h-6 text-emerald-400" /> Asset Categories
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">{items.length} categories</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setEditing(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}
          >
            <Plus className="w-4 h-4" /> New Category
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Tag className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500 mb-4">No categories yet</p>
          <button
            onClick={() => setShowModal(true)}
            className="text-sm text-emerald-400 hover:text-emerald-300"
          >
            Create your first category →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((cat) => {
            const color = DEP_METHOD_COLORS[cat.depreciation_method] ?? "#6b7280";
            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-white/[0.07] p-5 bg-white/[0.02] hover:bg-white/[0.04] transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}20` }}>
                      <Tag className="w-5 h-5" style={{ color }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{cat.name}</p>
                      {cat.asset_count !== undefined && (
                        <p className="text-xs text-gray-500">{cat.asset_count} assets</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => { setEditing(cat); setShowModal(true); }}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(cat.id)}
                      disabled={deleting === cat.id}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {cat.description && (
                  <p className="text-xs text-gray-500 mb-3 line-clamp-2">{cat.description}</p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-600">Depreciation Method</span>
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full"
                      style={{ color, background: `${color}20` }}
                    >
                      {DEP_METHOD_LABELS[cat.depreciation_method] ?? cat.depreciation_method}
                    </span>
                  </div>
                  {cat.useful_life_years && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Useful Life</span>
                      <span className="text-xs text-gray-300">{cat.useful_life_years} years</span>
                    </div>
                  )}
                  {cat.salvage_percent !== undefined && cat.salvage_percent !== null && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Salvage Value</span>
                      <span className="text-xs text-gray-300">{cat.salvage_percent}%</span>
                    </div>
                  )}
                  {cat.depreciation_rate !== undefined && cat.depreciation_rate !== null && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Dep. Rate</span>
                      <span className="text-xs text-gray-300">{cat.depreciation_rate}%</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <CategoryModal
          initial={editing}
          onClose={() => { setShowModal(false); setEditing(null); }}
          onSaved={load}
        />
      )}
    </div>
  );
}

function CategoryModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: Category | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    depreciation_method: initial?.depreciation_method ?? "straight_line",
    useful_life_years: initial?.useful_life_years?.toString() ?? "",
    salvage_percent: initial?.salvage_percent?.toString() ?? "",
    depreciation_rate: initial?.depreciation_rate?.toString() ?? "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        depreciation_method: form.depreciation_method,
      };
      if (form.description) payload.description = form.description;
      if (form.useful_life_years) payload.useful_life_years = parseFloat(form.useful_life_years);
      if (form.salvage_percent) payload.salvage_percent = parseFloat(form.salvage_percent);
      if (form.depreciation_rate) payload.depreciation_rate = parseFloat(form.depreciation_rate);

      if (initial) {
        await api.put(`/assets/categories/${initial.id}`, payload);
        toast.success("Category updated");
      } else {
        await api.post("/assets/categories", payload);
        toast.success("Category created");
      }
      onSaved();
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500/60 transition-all";
  const SEL = "w-full bg-[#0f1117] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500/60";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] p-6" style={{ background: "#13141f" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">{initial ? "Edit Category" : "New Category"}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LBL}>Category Name *</label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Machinery, IT Equipment"
              className={INP}
              required
            />
          </div>
          <div>
            <label className={LBL}>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
              className={INP}
              placeholder="Optional description"
            />
          </div>
          <div>
            <label className={LBL}>Depreciation Method</label>
            <select value={form.depreciation_method} onChange={(e) => set("depreciation_method", e.target.value)} className={SEL}>
              <option value="straight_line">Straight Line</option>
              <option value="reducing_balance">Reducing Balance</option>
              <option value="none">None</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LBL}>Useful Life (yrs)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={form.useful_life_years}
                onChange={(e) => set("useful_life_years", e.target.value)}
                placeholder="5"
                className={INP}
              />
            </div>
            <div>
              <label className={LBL}>Salvage %</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.salvage_percent}
                onChange={(e) => set("salvage_percent", e.target.value)}
                placeholder="10"
                className={INP}
              />
            </div>
            <div>
              <label className={LBL}>Dep. Rate %</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.depreciation_rate}
                onChange={(e) => set("depreciation_rate", e.target.value)}
                placeholder="20"
                className={INP}
              />
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 transition-opacity"
              style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}
            >
              {loading ? "Saving…" : initial ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
