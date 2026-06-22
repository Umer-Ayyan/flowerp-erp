"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, X, Loader2 } from "lucide-react";

interface TradingDeal {
  id: string;
  deal_number: string;
  deal_type: string;
  commodity: string;
  quantity: number;
  unit: string;
  buying_price: number;
  selling_price: number;
  margin: number;
  supplier_name: string | null;
  buyer_name: string | null;
  origin_country: string | null;
  destination_country: string | null;
  status: string;
  deal_date: string | null;
  delivery_date: string | null;
  lc_number: string | null;
}

const STATUS_COLORS: Record<string, string> = {
  negotiating: "bg-amber-500/20 text-amber-400",
  confirmed: "bg-blue-500/20 text-blue-400",
  in_transit: "bg-violet-500/20 text-violet-400",
  delivered: "bg-emerald-500/20 text-emerald-400",
  settled: "bg-slate-500/20 text-slate-400",
};

const TABS = ["all", "negotiating", "confirmed", "in_transit", "delivered", "settled"];

export default function TradingDealsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    deal_number: "", deal_type: "local", commodity: "", quantity: "", unit: "MT",
    buying_price: "", selling_price: "", margin: "",
    supplier_name: "", buyer_name: "", origin_country: "", destination_country: "",
    status: "negotiating", deal_date: "", delivery_date: "", lc_number: "", notes: "",
  });

  const { data: deals = [], isLoading } = useQuery<TradingDeal[]>({
    queryKey: ["trading-deals"],
    queryFn: async () => (await api.get("/trading/deals")).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: object) => api.post("/trading/deals", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trading-deals"] });
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      quantity: parseFloat(form.quantity) || 0,
      buying_price: parseFloat(form.buying_price) || 0,
      selling_price: parseFloat(form.selling_price) || 0,
      margin: parseFloat(form.margin) || 0,
      deal_date: form.deal_date || null,
      delivery_date: form.delivery_date || null,
    });
  };

  const filtered = tab === "all" ? deals : deals.filter((d) => d.status === tab);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Trading Deals</h1>
          <p className="text-slate-400 text-sm mt-1">Import, export &amp; local commodity deals</p>
        </div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-xl font-medium transition-colors text-sm">
          <Plus className="w-4 h-4" /> New Deal
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${tab === t ? "bg-violet-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
            {t.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="px-4 py-3 text-left font-medium">Deal #</th>
              <th className="px-4 py-3 text-left font-medium">Type</th>
              <th className="px-4 py-3 text-left font-medium">Commodity</th>
              <th className="px-4 py-3 text-right font-medium">Qty</th>
              <th className="px-4 py-3 text-right font-medium">Buy Price</th>
              <th className="px-4 py-3 text-right font-medium">Sell Price</th>
              <th className="px-4 py-3 text-right font-medium">Margin</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">No deals found</td></tr>
            ) : (
              filtered.map((d) => (
                <tr key={d.id} className="border-t border-slate-700/40 hover:bg-slate-700/20">
                  <td className="px-4 py-3 font-medium text-violet-400">{d.deal_number}</td>
                  <td className="px-4 py-3 capitalize text-slate-400">{d.deal_type}</td>
                  <td className="px-4 py-3">
                    <p>{d.commodity}</p>
                    {(d.supplier_name || d.buyer_name) && (
                      <p className="text-xs text-slate-500">{[d.supplier_name, d.buyer_name].filter(Boolean).join(" → ")}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">{d.quantity.toLocaleString()} {d.unit}</td>
                  <td className="px-4 py-3 text-right">{d.buying_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">{d.selling_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">{d.margin.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[d.status] ?? "bg-slate-500/20 text-slate-400"}`}>
                      {d.status.replace("_", " ")}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Deal</h2>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Deal Type</label>
                <select value={form.deal_type} onChange={(e) => setForm((f) => ({ ...f, deal_type: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["import", "export", "local"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {[
                ["Deal Number", "deal_number", "text"],
                ["Commodity", "commodity", "text"],
                ["Quantity", "quantity", "number"],
                ["Unit", "unit", "text"],
                ["Buying Price", "buying_price", "number"],
                ["Selling Price", "selling_price", "number"],
                ["Margin", "margin", "number"],
                ["Supplier Name", "supplier_name", "text"],
                ["Buyer Name", "buyer_name", "text"],
                ["Origin Country", "origin_country", "text"],
                ["Destination Country", "destination_country", "text"],
                ["Deal Date", "deal_date", "date"],
                ["Delivery Date", "delivery_date", "date"],
                ["LC Number", "lc_number", "text"],
                ["Notes", "notes", "text"],
              ].map(([label, key, type]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-400 mb-1">{label}</label>
                  <input type={type} step="any" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    required={key === "deal_number" || key === "commodity"} />
                </div>
              ))}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500">
                  {["negotiating", "confirmed", "in_transit", "delivered", "settled"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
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
