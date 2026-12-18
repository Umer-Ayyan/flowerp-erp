"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  FileText, Plus, Search, X, Edit2, Trash2, Loader2,
  CalendarDays, User, Phone, Mail, DollarSign, Clock, AlertTriangle,
} from "lucide-react";

interface CoveredItem { name: string; serial?: string; model?: string; }
interface Contract {
  id: string; contract_no: string; customer_name: string; customer_phone?: string;
  customer_email?: string; customer_address?: string;
  contract_type: string; status: string; title: string; description?: string;
  scope_of_work?: string; start_date: string; end_date: string;
  value: number; billing_cycle: string; payment_terms: number;
  covered_items: CoveredItem[]; inclusions?: string; exclusions?: string;
  visits_per_year?: number; response_time_hours?: number;
  assigned_team?: string; notes?: string; days_remaining: number; is_expiring_soon: boolean;
}

const TYPE_COLORS: Record<string, string> = {
  amc: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  warranty: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  rental: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  support: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  one_time: "text-gray-400 bg-gray-500/10 border-gray-500/20",
};
const STATUS_COLORS: Record<string, string> = {
  active: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  draft: "text-gray-400 bg-gray-500/10 border-gray-500/20",
  expired: "text-red-400 bg-red-500/10 border-red-500/20",
  cancelled: "text-red-400 bg-red-500/10 border-red-500/20",
  suspended: "text-amber-400 bg-amber-500/10 border-amber-500/20",
};

const BLANK: Partial<Contract> = {
  customer_name: "", customer_phone: "", customer_email: "", customer_address: "",
  contract_type: "amc", status: "draft", title: "", description: "", scope_of_work: "",
  start_date: "", end_date: "", value: 0, billing_cycle: "monthly", payment_terms: 30,
  covered_items: [], inclusions: "", exclusions: "", visits_per_year: undefined,
  response_time_hours: 24, assigned_team: "", notes: "",
};

export default function ContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Contract>>(BLANK);
  const [saving, setSaving] = useState(false);
  const [newItem, setNewItem] = useState({ name: "", serial: "", model: "" });

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.contract_type = typeFilter;
      const { data } = await api.get("/services/contracts", { params });
      setContracts(data.items || []);
    } catch { toast.error("Failed to load contracts"); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, statusFilter, typeFilter]);

  const openCreate = () => { setEditing({ ...BLANK, covered_items: [] }); setModal(true); };
  const openEdit = (c: Contract) => { setEditing({ ...c }); setModal(true); };

  const save = async () => {
    if (!editing.customer_name || !editing.title || !editing.start_date || !editing.end_date) {
      toast.error("Fill required fields"); return;
    }
    setSaving(true);
    try {
      if (editing.id) await api.put(`/services/contracts/${editing.id}`, editing);
      else await api.post("/services/contracts", editing);
      toast.success(editing.id ? "Updated" : "Contract created");
      setModal(false);
      await load();
    } catch { toast.error("Failed to save"); }
    setSaving(false);
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this contract?")) return;
    try {
      await api.delete(`/services/contracts/${id}`);
      toast.success("Deleted");
      await load();
    } catch { toast.error("Failed to delete"); }
  };

  const addCoveredItem = () => {
    if (!newItem.name) return;
    setEditing(prev => ({ ...prev, covered_items: [...(prev.covered_items || []), { ...newItem }] }));
    setNewItem({ name: "", serial: "", model: "" });
  };
  const removeCoveredItem = (idx: number) => {
    setEditing(prev => ({ ...prev, covered_items: (prev.covered_items || []).filter((_, i) => i !== idx) }));
  };

  const fmt = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 0 });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#101828] flex items-center gap-2">
            <FileText className="w-6 h-6 text-emerald-400" /> Service Contracts
          </h1>
          <p className="text-gray-500 text-sm mt-1">{contracts.length} contracts</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-all">
          <Plus className="w-4 h-4" /> New Contract
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contracts..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] placeholder-gray-500 focus:outline-none focus:border-emerald-500/50" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
          <option value="">All Status</option>
          {["active","draft","expired","cancelled","suspended"].map(s => <option key={s} value={s} className="bg-white">{s}</option>)}
        </select>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
          <option value="">All Types</option>
          {["amc","warranty","rental","support","one_time"].map(t => <option key={t} value={t} className="bg-white">{t}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>
      ) : contracts.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No contracts found</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                  <th className="px-4 py-3 text-left">Contract</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Period</th>
                  <th className="px-4 py-3 text-right">Value</th>
                  <th className="px-4 py-3 text-left">Expires</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {contracts.map(c => (
                  <tr key={c.id} className="hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#101828]">{c.title}</p>
                      <p className="text-gray-500 text-xs">{c.contract_no}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[#101828]">{c.customer_name}</p>
                      {c.customer_phone && <p className="text-gray-500 text-xs">{c.customer_phone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${TYPE_COLORS[c.contract_type] ?? TYPE_COLORS.one_time}`}>
                        {c.contract_type.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${STATUS_COLORS[c.status] ?? STATUS_COLORS.draft}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {c.start_date} → {c.end_date}
                    </td>
                    <td className="px-4 py-3 text-right text-[#101828] font-semibold">
                      PKR {fmt(c.value)}
                    </td>
                    <td className="px-4 py-3">
                      {c.is_expiring_soon ? (
                        <span className="flex items-center gap-1 text-amber-400 text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3" /> {c.days_remaining}d left
                        </span>
                      ) : (
                        <span className="text-gray-500 text-xs">{c.days_remaining}d left</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-[#101828] transition-all">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => remove(c.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-lg font-bold text-[#101828]">{editing.id ? "Edit" : "New"} Contract</h2>
              <button onClick={() => setModal(false)} className="text-gray-400 hover:text-[#101828]"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              {/* Customer Info */}
              <div className="col-span-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer Information</div>
              {[
                { label: "Customer Name *", key: "customer_name", span: 2 },
                { label: "Phone", key: "customer_phone" },
                { label: "Email", key: "customer_email" },
                { label: "Address", key: "customer_address", span: 2 },
              ].map(f => (
                <div key={f.key} className={f.span === 2 ? "col-span-2" : ""}>
                  <label className="block text-xs text-gray-400 mb-1">{f.label}</label>
                  <input value={(editing as any)[f.key] || ""} onChange={e => setEditing(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none focus:border-emerald-500/50" />
                </div>
              ))}

              {/* Contract Info */}
              <div className="col-span-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mt-2">Contract Details</div>
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Title *</label>
                <input value={editing.title || ""} onChange={e => setEditing(p => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none focus:border-emerald-500/50" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Type</label>
                <select value={editing.contract_type || "amc"} onChange={e => setEditing(p => ({ ...p, contract_type: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
                  {["amc","warranty","rental","support","one_time"].map(t => <option key={t} value={t} className="bg-white">{t.toUpperCase()}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Status</label>
                <select value={editing.status || "draft"} onChange={e => setEditing(p => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
                  {["draft","active","suspended","expired","cancelled"].map(s => <option key={s} value={s} className="bg-white">{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Start Date *</label>
                <input type="date" value={editing.start_date || ""} onChange={e => setEditing(p => ({ ...p, start_date: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">End Date *</label>
                <input type="date" value={editing.end_date || ""} onChange={e => setEditing(p => ({ ...p, end_date: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Contract Value</label>
                <input type="number" value={editing.value || ""} onChange={e => setEditing(p => ({ ...p, value: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Billing Cycle</label>
                <select value={editing.billing_cycle || "monthly"} onChange={e => setEditing(p => ({ ...p, billing_cycle: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none">
                  {["monthly","quarterly","yearly","one_time"].map(b => <option key={b} value={b} className="bg-white">{b}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Visits/Year</label>
                <input type="number" value={editing.visits_per_year || ""} onChange={e => setEditing(p => ({ ...p, visits_per_year: parseInt(e.target.value) || undefined }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Response Time (hrs)</label>
                <input type="number" value={editing.response_time_hours || ""} onChange={e => setEditing(p => ({ ...p, response_time_hours: parseInt(e.target.value) || undefined }))}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
              </div>

              {/* Scope */}
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Scope of Work</label>
                <textarea value={editing.scope_of_work || ""} onChange={e => setEditing(p => ({ ...p, scope_of_work: e.target.value }))} rows={3}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none resize-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Inclusions</label>
                <textarea value={editing.inclusions || ""} onChange={e => setEditing(p => ({ ...p, inclusions: e.target.value }))} rows={2}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none resize-none" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Exclusions</label>
                <textarea value={editing.exclusions || ""} onChange={e => setEditing(p => ({ ...p, exclusions: e.target.value }))} rows={2}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none resize-none" />
              </div>

              {/* Covered Items */}
              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-2">Covered Items / Equipment</label>
                <div className="space-y-2 mb-2">
                  {(editing.covered_items || []).map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white rounded-xl px-3 py-2">
                      <span className="text-[#101828] text-sm flex-1">{item.name} {item.serial && `(S/N: ${item.serial})`} {item.model && `- ${item.model}`}</span>
                      <button onClick={() => removeCoveredItem(idx)} className="text-red-400 hover:text-red-300"><X className="w-3 h-3" /></button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { ph: "Item Name *", key: "name" },
                    { ph: "Serial No", key: "serial" },
                    { ph: "Model", key: "model" },
                  ].map(f => (
                    <input key={f.key} placeholder={f.ph} value={(newItem as any)[f.key]}
                      onChange={e => setNewItem(p => ({ ...p, [f.key]: e.target.value }))}
                      className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none" />
                  ))}
                </div>
                <button onClick={addCoveredItem} className="mt-2 px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl text-gray-400 hover:text-[#101828] transition-all">
                  + Add Item
                </button>
              </div>

              <div className="col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Notes</label>
                <textarea value={editing.notes || ""} onChange={e => setEditing(p => ({ ...p, notes: e.target.value }))} rows={2}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-[#101828] focus:outline-none resize-none" />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
              <button onClick={() => setModal(false)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm hover:bg-gray-100 transition-all">Cancel</button>
              <button onClick={save} disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-all disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {editing.id ? "Update" : "Create Contract"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
