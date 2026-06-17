"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { Search, RefreshCw, ShieldCheck, ShieldX, LogIn, LogOut, User, Building2, Key } from "lucide-react";

interface AuditEntry {
  id: string; user_email?: string; org_slug?: string;
  action: string; resource?: string; resource_id?: string;
  detail?: string; ip_address?: string; success: boolean; created_at?: string;
}

const ACTION_ICON: Record<string, any> = {
  login: LogIn, logout: LogOut, login_failed: ShieldX,
  user_created: User, user_locked: ShieldX, user_unlocked: ShieldCheck,
  org_suspended: Building2, org_activated: Building2, trial_extended: Key,
  password_reset: Key, plan_changed: Key,
};

const ACTION_COLOR: Record<string, string> = {
  login:          "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  logout:         "text-gray-400 bg-gray-500/10 border-gray-500/20",
  login_failed:   "text-red-400 bg-red-500/10 border-red-500/20",
  user_created:   "text-blue-400 bg-blue-500/10 border-blue-500/20",
  user_locked:    "text-red-400 bg-red-500/10 border-red-500/20",
  user_unlocked:  "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  org_suspended:  "text-orange-400 bg-orange-500/10 border-orange-500/20",
  org_activated:  "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  trial_extended: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  plan_changed:   "text-violet-400 bg-violet-500/10 border-violet-500/20",
  password_reset: "text-violet-400 bg-violet-500/10 border-violet-500/20",
};

const ACTIONS = [
  "login","logout","login_failed","user_created","user_updated","user_deleted",
  "user_locked","user_unlocked","org_updated","org_suspended","org_activated",
  "org_deleted","trial_extended","plan_changed","password_reset",
];

function timeStr(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const PAGE_SIZE = 30;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
      if (actionFilter) params.set("action", actionFilter);
      const { data } = await api.get(`/auth/superadmin/audit-logs?${params}`);
      setLogs(data.items);
      setTotal(data.total);
    } catch {}
    setLoading(false);
  }, [page, actionFilter]);

  useEffect(() => { load(); }, [load]);

  const filtered = search
    ? logs.filter(l =>
        l.user_email?.includes(search) ||
        l.org_slug?.includes(search) ||
        l.ip_address?.includes(search) ||
        l.detail?.toLowerCase().includes(search.toLowerCase())
      )
    : logs;

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Audit Logs</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total events — immutable trail of all actions</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-sm text-gray-300 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by email, org, IP, detail..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/8 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50" />
        </div>
        <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }}
          className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/8 text-sm text-gray-300 focus:outline-none focus:border-violet-500/50">
          <option value="">All Actions</option>
          {ACTIONS.map(a => <option key={a} value={a}>{a.replace(/_/g, " ")}</option>)}
        </select>
      </div>

      <div className="rounded-2xl border border-white/8 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.015]">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Action</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Organization</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Detail</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">IP Address</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i}>{[...Array(6)].map((_, j) => (
                    <td key={j} className="px-4 py-4"><div className="h-4 bg-white/5 rounded animate-pulse" /></td>
                  ))}</tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-16 text-gray-600">No audit logs yet</td></tr>
              ) : filtered.map((log, i) => {
                const Icon = ACTION_ICON[log.action] || ShieldCheck;
                const color = ACTION_COLOR[log.action] || "text-gray-400 bg-gray-500/10 border-gray-500/20";
                return (
                  <motion.tr key={log.id}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }}
                    className={`hover:bg-white/[0.02] transition-colors ${!log.success ? "bg-red-500/[0.02]" : ""}`}>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${color}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${color}`}>
                          {log.action.replace(/_/g, " ")}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-gray-300">{log.user_email || "—"}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-400">{log.org_slug || "—"}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500 max-w-[200px] truncate">{log.detail || "—"}</td>
                    <td className="px-4 py-3.5 text-xs font-mono text-gray-600">{log.ip_address || "—"}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500 whitespace-nowrap">{timeStr(log.created_at)}</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="border-t border-white/5 px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Page {page} of {totalPages} · {total} total events</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/8 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-40 transition-all">Previous</button>
              <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/8 text-xs text-gray-300 hover:bg-white/10 disabled:opacity-40 transition-all">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
