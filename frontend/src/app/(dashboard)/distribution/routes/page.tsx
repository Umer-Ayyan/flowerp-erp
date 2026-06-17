"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, MapPin, Edit2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

interface Route {
  id: string;
  name: string;
  code: string;
  area: string;
  salesperson_name?: string;
  customer_count?: number;
  is_active: boolean;
}

export default function RoutesPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Route | null>(null);
  const [form, setForm] = useState({ name: "", code: "", area: "", salesperson_name: "" });

  const { data, isLoading } = useQuery<{ items: Route[] }>({
    queryKey: ["routes"],
    queryFn: () => api.get("/distribution/routes?limit=100").then((r) => r.data),
  });

  const saveMut = useMutation({
    mutationFn: (body: any) => editing ? api.patch(`/distribution/routes/${editing.id}`, body) : api.post("/distribution/routes", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["routes"] }); close(); toast.success(editing ? "Updated" : "Route created"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to save"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/distribution/routes/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["routes"] }); toast.success("Deleted"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to delete"),
  });

  const open = (r?: Route) => {
    if (r) { setEditing(r); setForm({ name: r.name, code: r.code, area: r.area, salesperson_name: r.salesperson_name || "" }); }
    else { setEditing(null); setForm({ name: "", code: "", area: "", salesperson_name: "" }); }
    setShowModal(true);
  };
  const close = () => { setShowModal(false); setEditing(null); };

  const routes = data?.items ?? [];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Distribution Routes</h1>
          <p className="text-sm text-gray-500 mt-0.5">Sales territories and delivery routes</p>
        </div>
        <button onClick={() => open()} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="h-4 w-4" /> New Route
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>{["Code", "Route Name", "Area", "Salesperson", "Customers", "Status", ""].map((h) => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" style={{ width: `${60 + i * 8}%` }} /></td></tr>
            )) : routes.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-16 text-gray-400">
                <MapPin className="h-10 w-10 mx-auto mb-2 opacity-30" /><p>No routes defined yet</p>
              </td></tr>
            ) : routes.map((r) => (
              <tr key={r.id} className="hover:bg-violet-50/30 transition-colors">
                <td className="px-4 py-3 font-mono text-blue-700 font-medium">{r.code}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{r.name}</td>
                <td className="px-4 py-3 text-gray-600">{r.area}</td>
                <td className="px-4 py-3 text-gray-600">{r.salesperson_name || "—"}</td>
                <td className="px-4 py-3 text-gray-600">{r.customer_count ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${r.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                    {r.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => open(r)} className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"><Edit2 className="h-4 w-4" /></button>
                    <button onClick={() => deleteMut.mutate(r.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{editing ? "Edit Route" : "New Route"}</h2>
              <button onClick={close} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Route Code", key: "code", placeholder: "RT-001" },
                  { label: "Route Name", key: "name", placeholder: "Karachi North" },
                  { label: "Area / Zone", key: "area", placeholder: "North Karachi" },
                  { label: "Salesperson", key: "salesperson_name", placeholder: "Ahmed Khan" },
                ].map(({ label, key, placeholder }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">{label}</label>
                    <input value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
              <button onClick={close} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancel</button>
              <button onClick={() => saveMut.mutate(form)} disabled={saveMut.isPending || !form.name || !form.code} className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50">
                {saveMut.isPending ? "Saving..." : editing ? "Update" : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
