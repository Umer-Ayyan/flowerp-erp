"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import { Briefcase, Plus, Search, RefreshCw, ArrowRight, TrendingUp, DollarSign } from "lucide-react";

interface Job {
  id: string;
  job_no: string;
  job_type: string;
  status: string;
  customer_name?: string;
  shipper_name?: string;
  consignee_name?: string;
  mode?: string;
  origin_port?: string;
  destination_port?: string;
  carrier?: string;
  etd?: string;
  eta?: string;
  selling_total?: number;
  buying_total?: number;
  profit?: number;
  currency?: string;
  assigned_to?: string;
  created_at: string;
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:       { label: "Draft",       color: "#6b7280" },
  confirmed:   { label: "Confirmed",   color: "#3b82f6" },
  in_progress: { label: "In Progress", color: "#f97316" },
  at_customs:  { label: "At Customs",  color: "#eab308" },
  completed:   { label: "Completed",   color: "#10b981" },
  cancelled:   { label: "Cancelled",   color: "#ef4444" },
};
const TYPE_CFG: Record<string, { label: string; color: string }> = {
  import:  { label: "Import",  color: "#3b82f6" },
  export:  { label: "Export",  color: "#10b981" },
  transit: { label: "Transit", color: "#f97316" },
  local:   { label: "Local",   color: "#8b5cf6" },
};

export default function JobsPage() {
  const [jobs, setJobs]         = useState<Job[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState("");
  const [statusF, setStatusF]   = useState("");
  const [typeF, setTypeF]       = useState("");
  const [page, setPage]         = useState(1);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: "20" };
      if (search) params.search = search;
      if (statusF) params.status = statusF;
      if (typeF) params.job_type = typeF;
      const { data } = await api.get("/jobs", { params });
      setJobs(data.items); setTotal(data.total);
    } catch { toast.error("Failed to load jobs"); }
    finally { setLoading(false); }
  }, [page, search, statusF, typeF]);

  useEffect(() => { fetch(); }, [fetch]);

  // KPIs
  const totalRevenue = jobs.reduce((a, j) => a + (j.selling_total ?? 0), 0);
  const totalProfit  = jobs.reduce((a, j) => a + (j.profit ?? 0), 0);
  const active       = jobs.filter(j => ["confirmed","in_progress","at_customs"].includes(j.status)).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-violet-400" /> Job Orders
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Central dossier for every freight job</p>
        </div>
        <Link href="/jobs/new">
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
            <Plus className="w-4 h-4" /> New Job
          </motion.button>
        </Link>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-2xl border border-violet-500/20 p-4" style={{ background: "#7c3aed10" }}>
          <p className="text-xs text-gray-500 uppercase tracking-wider">Total Jobs</p>
          <p className="text-3xl font-bold text-violet-400 mt-1">{total}</p>
        </div>
        <div className="rounded-2xl border border-blue-500/20 p-4" style={{ background: "#3b82f610" }}>
          <p className="text-xs text-gray-500 uppercase tracking-wider">Active</p>
          <p className="text-3xl font-bold text-blue-400 mt-1">{active}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/20 p-4" style={{ background: "#10b98110" }}>
          <p className="text-xs text-gray-500 uppercase tracking-wider flex items-center gap-1"><TrendingUp className="w-3 h-3" />Total Profit</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">${totalProfit.toLocaleString()}</p>
          <p className="text-xs text-gray-600 mt-0.5">Revenue: ${totalRevenue.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search job no, customer, consignee…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <select value={typeF} onChange={e => { setTypeF(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Types</option>
          {Object.entries(TYPE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={statusF} onChange={e => { setStatusF(e.target.value); setPage(1); }} className={SEL}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button onClick={fetch} className="p-2.5 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/[0.07] overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-16">
            <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
            <p className="text-gray-500">No jobs yet</p>
            <p className="text-xs text-gray-600 mt-1">Create your first job order</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Job No", "Type", "Customer", "Route", "ETA", "Sell / Buy / Profit", "Status", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {jobs.map(j => {
                  const st = STATUS_CFG[j.status] ?? STATUS_CFG.draft;
                  const tp = TYPE_CFG[j.job_type] ?? TYPE_CFG.import;
                  const profitPositive = (j.profit ?? 0) >= 0;
                  return (
                    <tr key={j.id} className="hover:bg-white/[0.03] transition-colors cursor-pointer">
                      <td className="px-4 py-3.5">
                        <Link href={`/jobs/${j.id}`} className="text-sm font-bold text-violet-400 hover:text-violet-300">
                          {j.job_no}
                        </Link>
                        {j.carrier && <p className="text-xs text-gray-600">{j.carrier}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{ color: tp.color, background: `${tp.color}20` }}>
                          {tp.label}
                        </span>
                        {j.mode && <p className="text-xs text-gray-600 mt-0.5 capitalize">{j.mode}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm text-gray-300">{j.customer_name || j.shipper_name || "—"}</p>
                        {j.consignee_name && <p className="text-xs text-gray-600">→ {j.consignee_name}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1 text-xs text-gray-400">
                          <span>{j.origin_port || "—"}</span>
                          <ArrowRight className="w-3 h-3 text-gray-600" />
                          <span>{j.destination_port || "—"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-gray-400">{j.eta ? new Date(j.eta).toLocaleDateString() : "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        {j.selling_total ? (
                          <div className="text-xs space-y-0.5">
                            <p className="text-white font-semibold">${j.selling_total.toLocaleString()}</p>
                            {j.buying_total && <p className="text-gray-600">Cost: ${j.buying_total.toLocaleString()}</p>}
                            {j.profit !== undefined && j.profit !== null && (
                              <p className={`font-semibold flex items-center gap-0.5 ${profitPositive ? "text-emerald-400" : "text-red-400"}`}>
                                <DollarSign className="w-3 h-3" />{j.profit.toLocaleString()}
                              </p>
                            )}
                          </div>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{ color: st.color, background: `${st.color}15` }}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link href={`/jobs/${j.id}`} className="text-xs text-blue-400 hover:text-blue-300">View</Link>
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
          <p className="text-xs text-gray-600">Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} of {total}</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className={PGBTN}>Previous</button>
            <button disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)} className={PGBTN}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

const SEL = "bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
const PGBTN = "px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs text-gray-400 disabled:opacity-40 hover:bg-white/5 transition-colors";
