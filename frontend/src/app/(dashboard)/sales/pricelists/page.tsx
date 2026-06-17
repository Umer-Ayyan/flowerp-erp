"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, Tag, Edit2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

interface PriceList {
  id: string;
  name: string;
  currency: string;
  discount_percent: number;
  is_default: boolean;
  customer_count?: number;
}

const CURRENCIES = ["PKR", "USD", "AED", "GBP"];

export default function PriceListsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PriceList | null>(null);
  const [form, setForm] = useState({ name: "", currency: "PKR", discount_percent: 0, is_default: false });

  const { data, isLoading } = useQuery<{ items: PriceList[] }>({
    queryKey: ["pricelists"],
    queryFn: () => api.get("/sales/price-lists?limit=50").then((r) => r.data),
  });

  const saveMut = useMutation({
    mutationFn: (body: any) => editing ? api.put(`/sales/price-lists/${editing.id}`, body) : api.post("/sales/price-lists", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["pricelists"] }); close(); toast.success(editing ? "Updated" : "Price list created"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to save"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/sales/price-lists/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["pricelists"] }); toast.success("Deleted"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to delete"),
  });

  const open = (pl?: PriceList) => {
    if (pl) { setEditing(pl); setForm({ name: pl.name, currency: pl.currency, discount_percent: pl.discount_percent, is_default: pl.is_default }); }
    else { setEditing(null); setForm({ name: "", currency: "PKR", discount_percent: 0, is_default: false }); }
    setShowModal(true);
  };
  const close = () => { setShowModal(false); setEditing(null); };

  const lists = data?.items ?? [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Price Lists</h1>
          <p className="text-sm text-gray-500 mt-0.5">Customer-specific pricing and discount tiers</p>
        </div>
        <button onClick={() => open()} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="h-4 w-4" /> New Price List
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
            <div className="h-5 bg-gray-100 rounded w-2/3 mb-3" /><div className="h-4 bg-gray-100 rounded w-1/3" />
          </div>
        )) : lists.length === 0 ? (
          <div className="col-span-3 text-center py-16 text-gray-400">
            <Tag className="h-10 w-10 mx-auto mb-2 opacity-30" /><p>No price lists yet</p>
          </div>
        ) : lists.map((pl) => (
          <div key={pl.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">{pl.name}</h3>
                  {pl.is_default && <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full">Default</span>}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">{pl.currency}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => open(pl)} className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"><Edit2 className="h-4 w-4" /></button>
                <button onClick={() => deleteMut.mutate(pl.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Discount</span>
              <span className="font-semibold text-green-600">{pl.discount_percent}%</span>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{editing ? "Edit Price List" : "New Price List"}</h2>
              <button onClick={close} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: "Name", key: "name", placeholder: "e.g. Wholesale", type: "text" },
              ].map(({ label, key, placeholder, type }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">{label}</label>
                  <input type={type} value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Currency</label>
                  <select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Discount %</label>
                  <input type="number" min="0" max="100" step="0.01" value={form.discount_percent} onChange={(e) => setForm((f) => ({ ...f, discount_percent: parseFloat(e.target.value) || 0 }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_default} onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))} className="rounded" />
                <span className="text-sm text-gray-700">Set as default price list</span>
              </label>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
              <button onClick={close} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancel</button>
              <button onClick={() => saveMut.mutate(form)} disabled={saveMut.isPending || !form.name} className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50">
                {saveMut.isPending ? "Saving..." : editing ? "Update" : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
