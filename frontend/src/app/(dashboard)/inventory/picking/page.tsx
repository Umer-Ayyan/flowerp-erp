"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Plus, X, ClipboardList, Clock, CheckCircle, Loader2, QrCode } from "lucide-react";
import Link from "next/link";

interface PickList {
  id: string; pick_number: string; sales_order_number: string;
  customer_name: string; warehouse_name: string; assigned_to: string;
  status: string; created_at: string; items_total: number;
  items_done: number; progress_percent: number;
}
interface SalesOrder { id: string; number: string; customer_name?: string; }

const STATUS_COLOR: Record<string, string> = {
  pending:     "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  in_progress: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  completed:   "bg-green-500/20 text-green-400 border-green-500/30",
  cancelled:   "bg-red-500/20 text-red-400 border-red-500/30",
};
const STATUS_ICON: Record<string, React.ReactNode> = {
  pending:     <Clock className="w-3 h-3" />,
  in_progress: <Loader2 className="w-3 h-3 animate-spin" />,
  completed:   <CheckCircle className="w-3 h-3" />,
};

export default function PickingPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  const { data: stats } = useQuery({
    queryKey: ["picking-stats"],
    queryFn: () => api.get("/inventory/picking/stats/summary").then(r => r.data),
  });

  const { data: pickLists = [] } = useQuery<PickList[]>({
    queryKey: ["pick-lists", statusFilter],
    queryFn: () => api.get(`/inventory/picking${statusFilter ? `?status=${statusFilter}` : ""}`).then(r => r.data),
  });

  const { data: orders = [] } = useQuery<SalesOrder[]>({
    queryKey: ["sales-orders-for-picking"],
    queryFn: () => api.get("/sales/orders?status=confirmed&page_size=50").then(r => r.data?.items || r.data || []),
    enabled: showModal,
  });

  const create = useMutation({
    mutationFn: () => api.post("/inventory/picking", { sales_order_id: selectedOrder, assigned_to: assignedTo || undefined }),
    onSuccess: () => {
      toast.success("Pick list created!");
      qc.invalidateQueries({ queryKey: ["pick-lists"] });
      qc.invalidateQueries({ queryKey: ["picking-stats"] });
      setShowModal(false); setSelectedOrder(""); setAssignedTo("");
    },
    onError: () => toast.error("Failed to create pick list"),
  });

  const s = stats || {};
  const tabs = [
    { label: "All",         value: "",            count: (s.pending||0)+(s.in_progress||0)+(s.completed||0) },
    { label: "Pending",     value: "pending",      count: s.pending||0 },
    { label: "In Progress", value: "in_progress",  count: s.in_progress||0 },
    { label: "Completed",   value: "completed",    count: s.completed||0 },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Order Picking</h1>
          <p className="text-gray-400 text-sm mt-1">Warehouse picking lists — mobile optimized</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
          <Plus className="w-4 h-4" /> New Pick List
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Pending",     value: s.pending||0,     color: "#eab308" },
          { label: "In Progress", value: s.in_progress||0, color: "#3b82f6" },
          { label: "Completed",   value: s.completed||0,   color: "#10b981" },
        ].map(c => (
          <div key={c.label} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${c.color}20` }}>
              <ClipboardList className="w-4 h-4" style={{ color: c.color }} />
            </div>
            <p className="text-2xl font-bold text-white">{c.value}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {tabs.map(t => (
          <button key={t.value} onClick={() => setStatusFilter(t.value)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              statusFilter === t.value ? "bg-violet-600 text-white" : "bg-white/[0.04] text-gray-400 hover:text-white"
            }`}>
            {t.label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${statusFilter === t.value ? "bg-white/20" : "bg-white/10"}`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Pick Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {pickLists.map(pl => (
          <Link key={pl.id} href={`/inventory/picking/${pl.id}`}
            className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5 hover:border-violet-500/30 transition-all group block">

            {/* Top row */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-xs font-mono text-violet-400 font-bold">{pl.pick_number}</p>
                <p className="text-sm font-semibold text-white mt-0.5">SO: {pl.sales_order_number}</p>
              </div>
              <span className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${STATUS_COLOR[pl.status]}`}>
                {STATUS_ICON[pl.status]}
                {pl.status.replace("_", " ")}
              </span>
            </div>

            {/* Customer + Picker */}
            <p className="text-sm text-gray-300 mb-1">👤 {pl.customer_name}</p>
            {pl.assigned_to && <p className="text-xs text-gray-500 mb-3">Picker: {pl.assigned_to}</p>}
            {pl.warehouse_name && <p className="text-xs text-gray-500 mb-3">📦 {pl.warehouse_name}</p>}

            {/* Progress */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-gray-500">Progress</span>
                <span className="text-xs font-semibold text-white">{pl.items_done}/{pl.items_total} items</span>
              </div>
              <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pl.progress_percent}%`, background: pl.progress_percent === 100 ? "#10b981" : "linear-gradient(90deg,#7c3aed,#6d28d9)" }} />
              </div>
              <p className="text-xs text-gray-600 mt-1">{pl.progress_percent}% done</p>
            </div>

            <p className="text-xs text-violet-400 mt-3 group-hover:text-violet-300 transition-colors">
              {pl.status === "completed" ? "View details →" : "Start picking →"}
            </p>
          </Link>
        ))}

        {pickLists.length === 0 && (
          <div className="col-span-3 text-center py-20 text-gray-500">
            <ClipboardList className="w-14 h-14 mx-auto mb-3 opacity-20" />
            <p className="text-sm">No pick lists yet</p>
            <p className="text-xs mt-1">Create one from a confirmed sales order</p>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">New Pick List</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                  Sales Order
                </label>
                <select value={selectedOrder} onChange={e => setSelectedOrder(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60">
                  <option value="">Select a confirmed order</option>
                  {(Array.isArray(orders) ? orders : []).map((o: any) => (
                    <option key={o.id} value={o.id}>
                      {o.number} — {o.customer_name || o.customer?.name || ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                  Assign to Picker (optional)
                </label>
                <input value={assignedTo} onChange={e => setAssignedTo(e.target.value)}
                  placeholder="e.g. Ahmed Khan"
                  className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">
                Cancel
              </button>
              <button onClick={() => create.mutate()}
                disabled={create.isPending || !selectedOrder}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
                {create.isPending ? "Creating…" : "Create Pick List"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
