"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Search, Filter, Building2, ChevronRight, CheckCircle, XCircle,
  Clock, AlertTriangle, Users, Warehouse, RefreshCw, Plus,
} from "lucide-react";

interface Org {
  id: string; name: string; slug: string; email: string; phone?: string;
  country?: string; plan: string; status: string; is_demo: boolean;
  max_users: number; max_warehouses: number; user_count: number;
  trial_ends_at?: string; trial_days_left: number; is_trial_expired: boolean;
  created_at?: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  trial: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  suspended: "text-red-400 bg-red-500/10 border-red-500/20",
};

const PLAN_COLORS: Record<string, string> = {
  trial: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  starter: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  growth: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  enterprise: "text-orange-400 bg-orange-500/10 border-orange-500/20",
};

function Badge({ label, colorClass }: { label: string; colorClass: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold border ${colorClass}`}>
      {label}
    </span>
  );
}

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [includeDemo, setIncludeDemo] = useState(false);
  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      if (planFilter) params.set("plan", planFilter);
      if (includeDemo) params.set("include_demo", "true");
      const { data } = await api.get(`/auth/superadmin/organizations?${params}`);
      setOrgs(data.items);
      setTotal(data.total);
    } catch {}
    setLoading(false);
  }, [page, search, statusFilter, planFilter, includeDemo]);

  useEffect(() => { load(); }, [load]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Organizations</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total organizations</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-sm text-gray-300 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, slug, email..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/8 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
          />
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/8 text-sm text-gray-300 focus:outline-none focus:border-violet-500/50">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="trial">Trial</option>
          <option value="suspended">Suspended</option>
        </select>
        <select value={planFilter} onChange={e => { setPlanFilter(e.target.value); setPage(1); }}
          className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/8 text-sm text-gray-300 focus:outline-none focus:border-violet-500/50">
          <option value="">All Plans</option>
          <option value="trial">Trial</option>
          <option value="starter">Starter</option>
          <option value="growth">Growth</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer select-none">
          <input type="checkbox" checked={includeDemo} onChange={e => { setIncludeDemo(e.target.checked); setPage(1); }}
            className="accent-violet-500" />
          Include Demo
        </label>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/8 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.015]">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Organization</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Plan</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Users</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Trial</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Joined</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-4">
                        <div className="h-4 bg-white/5 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : orgs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-gray-600">No organizations found</td>
                </tr>
              ) : orgs.map((org, i) => (
                <motion.tr key={org.id}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}
                  className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
                        <span className="text-xs font-bold text-violet-400">{org.name[0]?.toUpperCase()}</span>
                      </div>
                      <div>
                        <p className="font-semibold text-white">{org.name}</p>
                        <p className="text-xs text-gray-500">{org.slug} · {org.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge label={org.plan.charAt(0).toUpperCase() + org.plan.slice(1)}
                      colorClass={PLAN_COLORS[org.plan] || "text-gray-400 bg-gray-500/10 border-gray-500/20"} />
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge label={org.status.charAt(0).toUpperCase() + org.status.slice(1)}
                      colorClass={STATUS_COLORS[org.status] || "text-gray-400 bg-gray-500/10 border-gray-500/20"} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-gray-300">
                      <Users className="w-3.5 h-3.5 text-gray-500" />
                      <span className="font-medium">{org.user_count}</span>
                      <span className="text-gray-600">/ {org.max_users}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {org.plan === "trial" ? (
                      org.is_trial_expired ? (
                        <span className="text-xs text-red-400 font-semibold">Expired</span>
                      ) : (
                        <span className={`text-xs font-semibold ${org.trial_days_left <= 3 ? "text-orange-400" : "text-amber-400"}`}>
                          {org.trial_days_left}d left
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-gray-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-gray-500">
                    {org.created_at ? new Date(org.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <Link href={`/admin/organizations/${org.id}`}
                      className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 font-medium transition-colors whitespace-nowrap">
                      Manage <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-white/5 px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/8 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-40 transition-all">
                Previous
              </button>
              <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/8 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-40 transition-all">
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
