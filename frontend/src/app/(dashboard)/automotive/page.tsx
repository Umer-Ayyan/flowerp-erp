"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Car, ClipboardList, CheckCircle, DollarSign, AlertTriangle } from "lucide-react";

interface DashboardData {
  active_jobs: number;
  ready_for_delivery: number;
  revenue_today: number;
  low_stock_count: number;
}

interface JobCard {
  id: string;
  job_number: string;
  vehicle_reg: string;
  vehicle_display: string;
  customer_name: string;
  date_in: string;
  status: string;
  total_amount: number;
}

interface SparePart {
  id: string;
  part_number: string;
  name: string;
  quantity: number;
  min_stock: number;
}

const STATUS_COLORS: Record<string, string> = {
  received: "bg-blue-500/20 text-blue-400",
  diagnosing: "bg-yellow-500/20 text-yellow-400",
  in_repair: "bg-orange-500/20 text-orange-400",
  ready: "bg-green-500/20 text-green-400",
  delivered: "bg-gray-500/20 text-gray-400",
};

export default function AutomotiveDashboard() {
  const { data: stats } = useQuery<DashboardData>({
    queryKey: ["automotive-dashboard"],
    queryFn: () => api.get("/automotive/dashboard"),
  });

  const { data: jobCards } = useQuery<JobCard[]>({
    queryKey: ["automotive-job-cards"],
    queryFn: () => api.get("/automotive/job-cards"),
  });

  const { data: lowStock } = useQuery<SparePart[]>({
    queryKey: ["automotive-low-stock"],
    queryFn: () => api.get("/automotive/spare-parts/low-stock"),
  });

  const statCards = [
    { label: "Active Jobs", value: stats?.active_jobs ?? 0, icon: ClipboardList, color: "text-blue-400" },
    { label: "Ready for Delivery", value: stats?.ready_for_delivery ?? 0, icon: CheckCircle, color: "text-green-400" },
    { label: "Revenue Today", value: `PKR ${(stats?.revenue_today ?? 0).toLocaleString()}`, icon: DollarSign, color: "text-violet-400" },
    { label: "Low Stock Parts", value: stats?.low_stock_count ?? 0, icon: AlertTriangle, color: "text-red-400" },
  ];

  const recent = (jobCards || []).slice(0, 10);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Car className="h-7 w-7 text-violet-400" />
        <h1 className="text-2xl font-bold text-[#101828]">Automotive Workshop</h1>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="bg-white rounded-xl p-5 border border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <span className="text-slate-400 text-sm">{card.label}</span>
              <card.icon className={`h-5 w-5 ${card.color}`} />
            </div>
            <div className="text-2xl font-bold text-[#101828]">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Job Cards */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-700">
          <div className="p-4 border-b border-slate-700">
            <h2 className="text-[#101828] font-semibold">Recent Job Cards</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 border-b border-slate-700">
                  <th className="text-left p-3">Job #</th>
                  <th className="text-left p-3">Vehicle</th>
                  <th className="text-left p-3">Customer</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-right p-3">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((jc) => (
                  <tr key={jc.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                    <td className="p-3 text-violet-400 font-mono">{jc.job_number}</td>
                    <td className="p-3 text-[#101828]">
                      <div className="font-medium">{jc.vehicle_reg}</div>
                      <div className="text-slate-400 text-xs">{jc.vehicle_display}</div>
                    </td>
                    <td className="p-3 text-slate-300">{jc.customer_name}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[jc.status] || "bg-slate-600 text-slate-300"}`}>
                        {jc.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="p-3 text-right text-[#101828]">PKR {jc.total_amount.toLocaleString()}</td>
                  </tr>
                ))}
                {recent.length === 0 && (
                  <tr><td colSpan={5} className="p-6 text-center text-slate-500">No job cards yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Parts */}
        <div className="bg-white rounded-xl border border-slate-700">
          <div className="p-4 border-b border-slate-700">
            <h2 className="text-[#101828] font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              Low Stock Alert
            </h2>
          </div>
          <div className="divide-y divide-slate-700">
            {(lowStock || []).map((part) => (
              <div key={part.id} className="p-3">
                <div className="text-[#101828] text-sm font-medium">{part.name}</div>
                <div className="text-slate-400 text-xs">{part.part_number}</div>
                <div className="text-red-400 text-xs mt-1">Qty: {part.quantity} / Min: {part.min_stock}</div>
              </div>
            ))}
            {(lowStock || []).length === 0 && (
              <div className="p-6 text-center text-slate-500 text-sm">All parts well stocked</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
