"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, ClipboardList } from "lucide-react";
import Link from "next/link";

interface JobCard {
  id: string;
  job_number: string;
  vehicle_reg: string;
  vehicle_display: string;
  customer_name: string;
  customer_phone: string;
  date_in: string;
  status: string;
  total_amount: number;
  estimated_cost: number;
}

const STATUS_COLORS: Record<string, string> = {
  received: "bg-blue-500/20 text-blue-400 border border-blue-500/30",
  diagnosing: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30",
  in_repair: "bg-orange-500/20 text-orange-400 border border-orange-500/30",
  ready: "bg-green-500/20 text-green-400 border border-green-500/30",
  delivered: "bg-gray-500/20 text-gray-400 border border-gray-500/30",
};

const TABS = ["all", "received", "diagnosing", "in_repair", "ready", "delivered"] as const;

export default function JobCardsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    vehicle_id: "",
    registration_no: "",
    customer_name: "",
    customer_phone: "",
    complaint: "",
    technician_name: "",
    estimated_cost: "",
    date_in: new Date().toISOString().split("T")[0],
  });

  const { data: jobCards = [] } = useQuery<JobCard[]>({
    queryKey: ["automotive-job-cards"],
    queryFn: () => api.get("/automotive/job-cards"),
  });

  const { data: vehicles = [] } = useQuery<{ id: string; reg_number: string; make: string; model: string; customer_name: string; customer_phone: string }[]>({
    queryKey: ["automotive-vehicles"],
    queryFn: () => api.get("/automotive/vehicles"),
  });

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.post("/automotive/job-cards", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automotive-job-cards"] });
      setShowModal(false);
      setForm({ vehicle_id: "", registration_no: "", customer_name: "", customer_phone: "", complaint: "", technician_name: "", estimated_cost: "", date_in: new Date().toISOString().split("T")[0] });
    },
  });

  const filtered = activeTab === "all" ? jobCards : jobCards.filter((jc) => jc.status === activeTab);

  const handleVehicleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = vehicles.find((v) => v.id === e.target.value);
    if (v) {
      setForm((f) => ({ ...f, vehicle_id: v.id, registration_no: v.reg_number, customer_name: v.customer_name || "", customer_phone: v.customer_phone || "" }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      vehicle_id: form.vehicle_id || undefined,
      customer_name: form.customer_name,
      customer_phone: form.customer_phone,
      complaint: form.complaint,
      technician_name: form.technician_name,
      estimated_cost: parseFloat(form.estimated_cost) || 0,
      date_in: form.date_in,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardList className="h-7 w-7 text-violet-400" />
          <h1 className="text-2xl font-bold text-[#101828]">Job Cards</h1>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-lg text-sm transition-colors">
          <Plus className="h-4 w-4" /> New Job Card
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-full text-sm transition-colors ${activeTab === tab ? "bg-violet-600 text-white" : "bg-white text-slate-400 hover:text-[#101828] border border-slate-700"}`}
          >
            {tab === "all" ? "All" : tab.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700 bg-white">
                <th className="text-left p-3">Job #</th>
                <th className="text-left p-3">Vehicle</th>
                <th className="text-left p-3">Customer</th>
                <th className="text-left p-3">Date In</th>
                <th className="text-left p-3">Status</th>
                <th className="text-right p-3">Amount</th>
                <th className="text-center p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((jc) => (
                <tr key={jc.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                  <td className="p-3 text-violet-400 font-mono font-semibold">{jc.job_number}</td>
                  <td className="p-3">
                    <div className="text-[#101828] font-medium">{jc.vehicle_reg || "–"}</div>
                    <div className="text-slate-400 text-xs">{jc.vehicle_display}</div>
                  </td>
                  <td className="p-3">
                    <div className="text-[#101828]">{jc.customer_name}</div>
                    <div className="text-slate-400 text-xs">{jc.customer_phone}</div>
                  </td>
                  <td className="p-3 text-slate-300">{jc.date_in ? new Date(jc.date_in).toLocaleDateString() : "–"}</td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[jc.status] || "bg-slate-600 text-slate-300"}`}>
                      {jc.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="p-3 text-right text-[#101828]">PKR {jc.total_amount.toLocaleString()}</td>
                  <td className="p-3 text-center">
                    <Link href={`/automotive/job-cards/${jc.id}`} className="text-violet-400 hover:text-violet-300 text-xs underline">View</Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">No job cards found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-700 rounded-2xl w-full max-w-lg">
            <div className="p-5 border-b border-slate-700 flex justify-between items-center">
              <h2 className="text-[#101828] font-semibold">New Job Card</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-[#101828]">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="text-slate-400 text-sm block mb-1">Select Vehicle (optional)</label>
                <select onChange={handleVehicleSelect} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm">
                  <option value="">-- Select or enter manually --</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>{v.reg_number} — {v.make} {v.model}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 text-sm block mb-1">Customer Name</label>
                  <input value={form.customer_name} onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm" required />
                </div>
                <div>
                  <label className="text-slate-400 text-sm block mb-1">Customer Phone</label>
                  <input value={form.customer_phone} onChange={(e) => setForm((f) => ({ ...f, customer_phone: e.target.value }))} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm" />
                </div>
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1">Complaint</label>
                <textarea value={form.complaint} onChange={(e) => setForm((f) => ({ ...f, complaint: e.target.value }))} rows={2} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 text-sm block mb-1">Technician</label>
                  <input value={form.technician_name} onChange={(e) => setForm((f) => ({ ...f, technician_name: e.target.value }))} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm" />
                </div>
                <div>
                  <label className="text-slate-400 text-sm block mb-1">Estimated Cost</label>
                  <input type="number" value={form.estimated_cost} onChange={(e) => setForm((f) => ({ ...f, estimated_cost: e.target.value }))} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm" />
                </div>
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1">Date In</label>
                <input type="date" value={form.date_in} onChange={(e) => setForm((f) => ({ ...f, date_in: e.target.value }))} className="w-full bg-white border border-slate-600 rounded-lg px-3 py-2 text-[#101828] text-sm" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-gray-100 hover:bg-slate-600 text-[#101828] py-2 rounded-lg text-sm">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="flex-1 bg-violet-600 hover:bg-violet-700 text-white py-2 rounded-lg text-sm disabled:opacity-50">
                  {createMutation.isPending ? "Creating..." : "Create Job Card"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
