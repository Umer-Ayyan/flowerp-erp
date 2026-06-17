"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Plus, CalendarOff, CheckCircle, XCircle } from "lucide-react";
import toast from "react-hot-toast";

interface LeaveRequest {
  id: string;
  employee_name: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

const LEAVE_TYPES = ["Annual", "Sick", "Casual", "Maternity", "Paternity", "Unpaid"];
const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function LeavesPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({ employee_id: "", leave_type: "Annual", start_date: "", end_date: "", reason: "" });

  const { data, isLoading } = useQuery<{ items: LeaveRequest[] }>({
    queryKey: ["leaves", statusFilter],
    queryFn: () => api.get(`/hr/attendance/leaves?limit=50${statusFilter !== "all" ? `&status=${statusFilter}` : ""}`).then((r) => r.data),
  });
  const { data: employees } = useQuery<{ items: { id: string; first_name: string; last_name: string }[] }>({
    queryKey: ["employees-list"],
    queryFn: () => api.get("/hr/employees?limit=200").then((r) => r.data),
  });

  const createMut = useMutation({
    mutationFn: (body: any) => api.post("/hr/attendance/leaves", body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["leaves"] }); setShowModal(false); toast.success("Leave request submitted"); setForm({ employee_id: "", leave_type: "Annual", start_date: "", end_date: "", reason: "" }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to submit"),
  });
  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/hr/attendance/leaves/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["leaves"] }); toast.success("Status updated"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to update"),
  });

  const leaves = data?.items ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leave Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Employee leave requests and approvals</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plus className="h-4 w-4" /> New Request
        </button>
      </div>

      <div className="flex gap-2">
        {["all", "pending", "approved", "rejected"].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${statusFilter === s ? "bg-blue-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:border-blue-300"}`}>
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>{["Employee", "Type", "From", "To", "Days", "Reason", "Status", "Actions"].map((h) => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" style={{ width: `${55 + i * 9}%` }} /></td></tr>
            )) : leaves.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-16 text-gray-400">
                <CalendarOff className="h-10 w-10 mx-auto mb-2 opacity-30" /><p>No leave requests found</p>
              </td></tr>
            ) : leaves.map((l) => (
              <tr key={l.id} className="hover:bg-violet-50/30 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900">{l.employee_name}</td>
                <td className="px-4 py-3 text-gray-600">{l.leave_type}</td>
                <td className="px-4 py-3 text-gray-600">{l.start_date?.slice(0, 10)}</td>
                <td className="px-4 py-3 text-gray-600">{l.end_date?.slice(0, 10)}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{l.days}</td>
                <td className="px-4 py-3 text-gray-500 max-w-xs truncate">{l.reason}</td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_STYLES[l.status] || "bg-gray-100 text-gray-600"}`}>{l.status}</span>
                </td>
                <td className="px-4 py-3">
                  {l.status === "pending" && (
                    <div className="flex gap-1">
                      <button onClick={() => updateStatus.mutate({ id: l.id, status: "approved" })} title="Approve" className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"><CheckCircle className="h-4 w-4" /></button>
                      <button onClick={() => updateStatus.mutate({ id: l.id, status: "rejected" })} title="Reject" className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><XCircle className="h-4 w-4" /></button>
                    </div>
                  )}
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
              <h2 className="text-lg font-bold text-gray-900">New Leave Request</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Employee</label>
                <select value={form.employee_id} onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                  <option value="">Select employee</option>
                  {employees?.items?.map((e) => <option key={e.id} value={e.id}>{e.first_name} {e.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Leave Type</label>
                <select value={form.leave_type} onChange={(e) => setForm((f) => ({ ...f, leave_type: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                  {LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Start Date</label>
                  <input type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">End Date</label>
                  <input type="date" value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Reason</label>
                <textarea value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} rows={3} placeholder="Brief reason for leave"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none" />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancel</button>
              <button onClick={() => createMut.mutate(form)} disabled={createMut.isPending || !form.employee_id || !form.start_date || !form.end_date}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50">
                {createMut.isPending ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
