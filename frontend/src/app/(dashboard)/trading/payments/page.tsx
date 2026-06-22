"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface DealPayment {
  id: string;
  deal_id: string;
  payment_date: string | null;
  amount: number;
  payment_type: string;
  bank_reference: string | null;
  notes: string | null;
}

interface Deal { id: string; deal_number: string; commodity: string; }

const TYPE_COLORS: Record<string, string> = {
  advance: "bg-blue-500/20 text-blue-400",
  partial: "bg-amber-500/20 text-amber-400",
  final: "bg-emerald-500/20 text-emerald-400",
};

export default function TradingPaymentsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    deal_id: "", payment_date: "", amount: "", payment_type: "partial", bank_reference: "", notes: "",
  });

  const { data: payments = [], isLoading } = useQuery<DealPayment[]>({
    queryKey: ["trading-payments"],
    queryFn: async () => (await api.get("/trading/payments")).data,
  });

  const { data: deals = [] } = useQuery<Deal[]>({
    queryKey: ["trading-deals"],
    queryFn: async () => (await api.get("/trading/deals")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/trading/payments", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trading-payments"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      deal_id: form.deal_id,
      payment_date: form.payment_date || null,
      amount: parseFloat(form.amount) || 0,
      payment_type: form.payment_type,
      bank_reference: form.bank_reference || null,
      notes: form.notes || null,
    });
  };

  const dealMap = Object.fromEntries(deals.map((d) => [d.id, d.deal_number]));

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Deal Payments</h1>
          <p className="text-slate-400 text-sm mt-1">Track payments received and made across deals</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> Add Payment
        </button>
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Deal</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-4 py-3 text-left font-medium">Type</th>
              <th className="px-4 py-3 text-left font-medium">Bank Ref</th>
              <th className="px-4 py-3 text-left font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : payments.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-slate-500">No payments recorded</td></tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{dealMap[p.deal_id] ?? p.deal_id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-slate-400">{p.payment_date ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">PKR {p.amount.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${TYPE_COLORS[p.payment_type] ?? "bg-slate-500/20 text-slate-400"}`}>{p.payment_type}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{p.bank_reference ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{p.notes ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Payment</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Deal</label>
                <select value={form.deal_id} onChange={(e) => setForm((f) => ({ ...f, deal_id: e.target.value }))} required
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  <option value="">Select deal...</option>
                  {deals.map((d) => <option key={d.id} value={d.id}>{d.deal_number} — {d.commodity}</option>)}
                </select>
              </div>
              {[
                ["Payment Date", "payment_date", "date"],
                ["Amount (PKR)", "amount", "number"],
                ["Bank Reference", "bank_reference", "text"],
                ["Notes", "notes", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "amount"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Payment Type</label>
                <select value={form.payment_type} onChange={(e) => setForm((f) => ({ ...f, payment_type: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["advance", "partial", "final"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="flex-1 border border-slate-600 text-slate-300 rounded-xl py-2 text-sm hover:bg-slate-800">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 bg-violet-600 hover:bg-violet-500 text-white rounded-xl py-2 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
