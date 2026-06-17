"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, BookOpen, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

interface JournalLine { account_id: string; description: string; debit: number; credit: number; }
interface JournalEntry { id: string; reference: string; date: string; description: string; total_debit: number; total_credit: number; status: string; }
interface Account { id: string; code: string; name: string; }

const emptyLine = (): JournalLine => ({ account_id: "", description: "", debit: 0, credit: 0 });

export default function JournalPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ reference: "", date: new Date().toISOString().slice(0, 10), description: "", lines: [emptyLine(), emptyLine()] });

  const { data, isLoading } = useQuery<{ items: JournalEntry[] }>({
    queryKey: ["journal"],
    queryFn: () => api.get("/finance/journal-entries?limit=50").then((r) => r.data),
  });
  const { data: accounts } = useQuery<{ items: Account[] }>({
    queryKey: ["accounts-list"],
    queryFn: () => api.get("/finance/accounts?limit=200").then((r) => r.data),
  });

  const createMut = useMutation({
    mutationFn: (body: any) => api.post("/finance/journal-entries", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["journal"] }); setShowModal(false); toast.success("Journal entry posted"); resetForm(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to post entry"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/finance/journal-entries/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["journal"] }); toast.success("Deleted"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to delete"),
  });

  const resetForm = () => setForm({ reference: "", date: new Date().toISOString().slice(0, 10), description: "", lines: [emptyLine(), emptyLine()] });
  const updateLine = (i: number, field: keyof JournalLine, val: string | number) =>
    setForm((f) => { const lines = [...f.lines]; lines[i] = { ...lines[i], [field]: val }; return { ...f, lines }; });

  const totalDebit = form.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = form.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const submit = () => {
    if (!balanced) { toast.error("Debits must equal credits"); return; }
    createMut.mutate({ ...form, lines: form.lines.filter((l) => l.account_id) });
  };

  const entries = data?.items ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Journal Entries</h1>
          <p className="text-sm text-gray-500 mt-0.5">Double-entry bookkeeping records</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="h-4 w-4" /> New Entry
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>{["Reference", "Date", "Description", "Debit", "Credit", "Status", ""].map((h) => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse w-3/4" /></td></tr>
            )) : entries.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-16 text-gray-400">
                <BookOpen className="h-10 w-10 mx-auto mb-2 opacity-30" /><p>No journal entries yet</p>
              </td></tr>
            ) : entries.map((e) => (
              <tr key={e.id} className="hover:bg-violet-50/30 transition-colors">
                <td className="px-4 py-3 font-mono text-blue-700 font-medium">{e.reference}</td>
                <td className="px-4 py-3 text-gray-600">{e.date?.slice(0, 10)}</td>
                <td className="px-4 py-3 text-gray-700 max-w-xs truncate">{e.description}</td>
                <td className="px-4 py-3 font-medium">₨{Number(e.total_debit).toLocaleString()}</td>
                <td className="px-4 py-3 font-medium">₨{Number(e.total_credit).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${e.status === "posted" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>{e.status}</span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => deleteMut.mutate(e.id)} className="text-gray-400 hover:text-red-500 p-1 rounded-lg hover:bg-red-50 transition-colors"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">New Journal Entry</h2>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Reference", key: "reference", placeholder: "JV-001", type: "text" },
                  { label: "Date", key: "date", placeholder: "", type: "date" },
                  { label: "Description", key: "description", placeholder: "Entry description", type: "text" },
                ].map(({ label, key, placeholder, type }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">{label}</label>
                    <input type={type} value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                ))}
              </div>

              <div className="border border-gray-100 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>{["Account", "Description", "Debit (Dr)", "Credit (Cr)", ""].map((h) => (
                      <th key={h} className="text-left px-3 py-2 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {form.lines.map((line, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2">
                          <select value={line.account_id} onChange={(e) => updateLine(i, "account_id", e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-500">
                            <option value="">Select account</option>
                            {accounts?.items?.map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input value={line.description} onChange={(e) => updateLine(i, "description", e.target.value)} placeholder="Note"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-500" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="0" value={line.debit || ""} onChange={(e) => updateLine(i, "debit", parseFloat(e.target.value) || 0)} placeholder="0"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-violet-500" />
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" min="0" value={line.credit || ""} onChange={(e) => updateLine(i, "credit", parseFloat(e.target.value) || 0)} placeholder="0"
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-violet-500" />
                        </td>
                        <td className="px-3 py-2 text-center">
                          {form.lines.length > 2 && (
                            <button onClick={() => setForm((f) => ({ ...f, lines: f.lines.filter((_, j) => j !== i) }))} className="text-red-400 hover:text-red-600 font-bold text-lg">×</button>
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 font-semibold">
                      <td colSpan={2} className="px-3 py-2 text-gray-500 text-xs uppercase">Totals</td>
                      <td className="px-3 py-2 text-right text-gray-900">₨{totalDebit.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-gray-900">₨{totalCredit.toLocaleString()}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
              {!balanced && totalDebit > 0 && (
                <p className="text-xs text-red-600 font-medium">Difference: ₨{Math.abs(totalDebit - totalCredit).toLocaleString()} — debits must equal credits</p>
              )}
              <button onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, emptyLine()] }))} className="text-sm text-violet-600 hover:text-blue-700 font-medium">+ Add Line</button>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
              <button onClick={() => { setShowModal(false); resetForm(); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancel</button>
              <button onClick={submit} disabled={createMut.isPending || !balanced} className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50">
                {createMut.isPending ? "Posting..." : "Post Entry"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
