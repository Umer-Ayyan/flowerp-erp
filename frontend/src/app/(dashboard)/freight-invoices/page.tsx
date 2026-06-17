"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Receipt, Plus, Search, RefreshCw, X, Trash2, DollarSign, AlertCircle } from "lucide-react";

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  currency: string;
  amount: number;
}

interface FreightInvoice {
  id: string;
  invoice_no: string;
  invoice_type: string;
  customer_name: string;
  job_ref?: string;
  issue_date?: string;
  due_date?: string;
  paid_date?: string;
  status: string;
  line_items?: LineItem[];
  subtotal?: number;
  tax_rate?: number;
  tax_amount?: number;
  total_amount?: number;
  paid_amount?: number;
  balance_due?: number;
  currency?: string;
  notes?: string;
  created_at: string;
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:     { label: "Draft",     color: "#6b7280" },
  issued:    { label: "Issued",    color: "#3b82f6" },
  partially_paid: { label: "Partial", color: "#f97316" },
  paid:      { label: "Paid",      color: "#10b981" },
  overdue:   { label: "Overdue",   color: "#ef4444" },
  cancelled: { label: "Cancelled", color: "#6b7280" },
};

const TYPE_CFG: Record<string, { label: string; color: string }> = {
  invoice:     { label: "Invoice",     color: "#3b82f6" },
  debit_note:  { label: "Debit Note",  color: "#f97316" },
  credit_note: { label: "Credit Note", color: "#10b981" },
  proforma:    { label: "Proforma",    color: "#8b5cf6" },
};

export default function FreightInvoicesPage() {
  const [invs, setInvs]       = useState<FreightInvoice[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("");
  const [page, setPage]       = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [form, setForm] = useState<Record<string, string>>({
    customer_name: "", invoice_type: "invoice", job_ref: "",
    issue_date: "", due_date: "", status: "draft",
    currency: "USD", tax_rate: "0", paid_amount: "0", notes: ""
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (statusF) params.status = statusF;
      const { data } = await api.get("/freight-invoices", { params });
      setInvs(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load invoices"); }
    finally { setLoading(false); }
  }, [page, search, statusF]);

  useEffect(() => { load(); }, [load]);

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const addLine = () => setLineItems(p => [...p, { description: "", quantity: 1, unit_price: 0, currency: form.currency || "USD", amount: 0 }]);
  const removeLine = (i: number) => setLineItems(p => p.filter((_, idx) => idx !== i));
  const updateLine = (i: number, k: keyof LineItem, v: string | number) =>
    setLineItems(p => p.map((l, idx) => {
      if (idx !== i) return l;
      const updated = { ...l, [k]: v };
      updated.amount = updated.quantity * updated.unit_price;
      return updated;
    }));

  const subtotal = lineItems.reduce((a, l) => a + l.amount, 0);
  const taxRate  = Number(form.tax_rate) || 0;
  const taxAmt   = subtotal * taxRate / 100;
  const totalAmt = subtotal + taxAmt;
  const paidAmt  = Number(form.paid_amount) || 0;
  const balance  = totalAmt - paidAmt;

  const create = async () => {
    if (!form.customer_name.trim()) { toast.error("Customer name required"); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(form).forEach(([k, v]) => { if (v !== "") payload[k] = v; });
      payload.tax_rate   = Number(form.tax_rate) || 0;
      payload.paid_amount = Number(form.paid_amount) || 0;
      if (lineItems.length > 0) {
        payload.line_items  = lineItems;
        payload.subtotal    = subtotal;
        payload.tax_amount  = taxAmt;
        payload.total_amount = totalAmt;
        payload.balance_due = balance;
      }
      await api.post("/freight-invoices", payload);
      toast.success("Invoice created");
      setShowNew(false);
      setLineItems([]);
      setForm({ customer_name: "", invoice_type: "invoice", job_ref: "", issue_date: "", due_date: "", status: "draft", currency: "USD", tax_rate: "0", paid_amount: "0", notes: "" });
      load();
    } catch { toast.error("Failed to create"); }
    finally { setSaving(false); }
  };

  // KPIs
  const totalOutstanding = invs.reduce((a, inv) => a + (inv.balance_due ?? 0), 0);
  const overdue = invs.filter(i => i.status === "overdue").length;
  const totalRevenue = invs.reduce((a, inv) => a + (inv.total_amount ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-violet-400" /> Freight Invoices
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Invoices, debit notes & credit notes</p>
        </div>
        <motion.button onClick={() => setShowNew(true)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
          <Plus className="w-4 h-4" /> New Invoice
        </motion.button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-4">
        <KPI label="Total Invoices" value={`${total}`} color="#7c3aed" />
        <KPI label="Total Billed" value={`$${totalRevenue.toLocaleString()}`} color="#3b82f6" />
        <KPI label="Outstanding" value={`$${totalOutstanding.toLocaleString()}`} color="#f97316" />
        <div className={`rounded-2xl border p-4 ${overdue > 0 ? "border-red-500/30" : "border-white/[0.07]"}`}
          style={{ background: overdue > 0 ? "#ef444410" : "rgba(255,255,255,0.02)" }}>
          <p className="text-xs text-gray-500 flex items-center gap-1">
            {overdue > 0 && <AlertCircle className="w-3 h-3 text-red-400" />} Overdue
          </p>
          <p className={`text-3xl font-bold mt-1 ${overdue > 0 ? "text-red-400" : "text-gray-400"}`}>{overdue}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search invoice no, customer…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <select value={statusF} onChange={e => { setStatusF(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button onClick={load} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : invs.length === 0 ? (
          <div className="text-center py-16">
            <Receipt className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
            <p className="text-gray-500">No invoices yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Invoice No","Type","Customer","Job Ref","Total","Paid","Balance","Due Date","Status"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {invs.map(inv => {
                  const st = STATUS_CFG[inv.status] ?? STATUS_CFG.draft;
                  const tp = TYPE_CFG[inv.invoice_type] ?? TYPE_CFG.invoice;
                  const overduePast = inv.due_date && new Date(inv.due_date) < new Date() && !["paid","cancelled"].includes(inv.status);
                  return (
                    <tr key={inv.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-bold text-violet-400 font-mono">{inv.invoice_no}</p>
                        <p className="text-xs text-gray-600">{inv.issue_date ? new Date(inv.issue_date).toLocaleDateString() : "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{ color: tp.color, background: `${tp.color}20` }}>{tp.label}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-gray-200">{inv.customer_name}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-blue-400">{inv.job_ref || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-white">${(inv.total_amount ?? 0).toLocaleString()}</p>
                        <p className="text-xs text-gray-600">{inv.currency ?? "USD"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-emerald-400">${(inv.paid_amount ?? 0).toLocaleString()}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className={`text-sm font-semibold flex items-center gap-1 ${(inv.balance_due ?? 0) > 0 ? "text-orange-400" : "text-gray-400"}`}>
                          {(inv.balance_due ?? 0) > 0 && <DollarSign className="w-3 h-3" />}
                          ${(inv.balance_due ?? 0).toLocaleString()}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className={`text-xs ${overduePast ? "text-red-400 font-semibold" : "text-gray-400"}`}>
                          {inv.due_date ? new Date(inv.due_date).toLocaleDateString() : "—"}
                          {overduePast && " ⚠"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: `${st.color}15` }}>{st.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {total > 20 && (
        <div className="flex justify-between items-center">
          <p className="text-xs text-gray-600">Showing {((page-1)*20)+1}–{Math.min(page*20,total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page===1} onClick={() => setPage(p=>p-1)} className={PGBTN}>Previous</button>
            <button disabled={page*20>=total} onClick={() => setPage(p=>p+1)} className={PGBTN}>Next</button>
          </div>
        </div>
      )}

      {/* New Invoice Modal */}
      <AnimatePresence>
        {showNew && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNew(false)} />
            <motion.div className="relative w-full max-w-2xl rounded-2xl border border-white/[0.1] p-6 space-y-5 overflow-y-auto max-h-[90vh]"
              style={{ background: "#0f0f1a" }}
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">New Invoice</h2>
                <button onClick={() => setShowNew(false)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <MF label="Customer Name *" value={form.customer_name} onChange={v => f("customer_name", v)} placeholder="Customer company" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Invoice Type</label>
                  <select value={form.invoice_type} onChange={e => f("invoice_type", e.target.value)} className={`${SEL} w-full`}>
                    {Object.entries(TYPE_CFG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <MF label="Job Ref" value={form.job_ref} onChange={v => f("job_ref", v)} placeholder="JOB-2025-001" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Status</label>
                  <select value={form.status} onChange={e => f("status", e.target.value)} className={`${SEL} w-full`}>
                    {Object.entries(STATUS_CFG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <MF label="Issue Date" value={form.issue_date} onChange={v => f("issue_date", v)} type="date" />
                <MF label="Due Date" value={form.due_date} onChange={v => f("due_date", v)} type="date" />
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500">Currency</label>
                  <select value={form.currency} onChange={e => f("currency", e.target.value)} className={`${SEL} w-full`}>
                    <option>USD</option><option>EUR</option><option>GBP</option><option>PKR</option><option>AED</option>
                  </select>
                </div>
                <MF label="Tax Rate (%)" value={form.tax_rate} onChange={v => f("tax_rate", v)} type="number" placeholder="0" />
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Line Items</p>
                  <button type="button" onClick={addLine}
                    className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300">
                    <Plus className="w-3.5 h-3.5" /> Add Line
                  </button>
                </div>
                {lineItems.map((l, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <input value={l.description} onChange={e => updateLine(i, "description", e.target.value)}
                      className={`${INP} col-span-4`} placeholder="Description" />
                    <input type="number" value={l.quantity || ""} onChange={e => updateLine(i, "quantity", Number(e.target.value))}
                      className={`${INP} col-span-2`} placeholder="Qty" />
                    <input type="number" value={l.unit_price || ""} onChange={e => updateLine(i, "unit_price", Number(e.target.value))}
                      className={`${INP} col-span-3`} placeholder="Unit Price" />
                    <span className="col-span-2 text-xs text-gray-400 text-right">${l.amount.toLocaleString()}</span>
                    <button type="button" onClick={() => removeLine(i)} className="col-span-1 text-red-400 hover:text-red-300 flex justify-center">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {lineItems.length > 0 && (
                  <div className="border-t border-white/[0.06] pt-2 space-y-1 text-xs text-right">
                    <div className="flex justify-between text-gray-500">
                      <span>Subtotal</span><span className="text-white">${subtotal.toLocaleString()}</span>
                    </div>
                    {taxRate > 0 && (
                      <div className="flex justify-between text-gray-500">
                        <span>Tax ({taxRate}%)</span><span className="text-white">${taxAmt.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-semibold text-sm">
                      <span className="text-gray-400">Total</span><span className="text-white">${totalAmt.toLocaleString()}</span>
                    </div>
                  </div>
                )}
              </div>

              <MF label="Paid Amount" value={form.paid_amount} onChange={v => f("paid_amount", v)} type="number" placeholder="0" />
              {lineItems.length > 0 && (
                <div className={`rounded-xl p-3 text-sm font-semibold flex justify-between ${balance > 0 ? "bg-orange-500/10 text-orange-400" : "bg-emerald-500/10 text-emerald-400"}`}>
                  <span>Balance Due</span>
                  <span>${balance.toLocaleString()}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs text-gray-500">Notes</label>
                <textarea value={form.notes} onChange={e => f("notes", e.target.value)} rows={2} className={`${INP} w-full`} />
              </div>

              <div className="flex gap-3 pt-2">
                <motion.button onClick={create} disabled={saving} whileHover={{ scale: 1.02 }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  {saving ? "Creating…" : "Create Invoice"}
                </motion.button>
                <button onClick={() => setShowNew(false)}
                  className="px-5 py-2.5 rounded-xl text-sm text-gray-400 border border-white/[0.08] hover:bg-white/5">
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function KPI({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: `${color}30`, background: `${color}08` }}>
      <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold mt-1" style={{ color }}>{value}</p>
    </div>
  );
}

function MF({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-gray-500">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${INP} w-full`} />
    </div>
  );
}

const INP = "bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/50";
const SEL = "bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const PGBTN = "px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors";
