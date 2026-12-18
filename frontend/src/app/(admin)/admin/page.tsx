"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Building2, Users, TrendingUp, AlertTriangle, Clock, CheckCircle,
  XCircle, Activity, ArrowRight, BarChart3, RefreshCw, Zap,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";

interface Stats {
  total_orgs: number;
  active_orgs: number;
  trial_orgs: number;
  expired_orgs: number;
  suspended_orgs: number;
  demo_orgs: number;
  total_users: number;
  new_orgs_30d: number;
  new_orgs_7d: number;
  total_orders: number;
  total_invoices: number;
  recent_signups: { date: string; signups: number }[];
}

interface ActivityEvent {
  type: string;
  title: string;
  subtitle: string;
  time: string;
}

function StatCard({ label, value, icon: Icon, color, sub, href }: any) {
  const card = (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className={`relative rounded-2xl border bg-white/[0.025] p-5 hover:bg-white/[0.04] transition-all duration-200 cursor-pointer group ${color.border}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${color.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
        {href && <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 transition-colors" />}
      </div>
      <p className="text-2xl font-extrabold text-white mb-1">{value ?? "—"}</p>
      <p className="text-sm text-gray-500">{label}</p>
      {sub && <p className="text-xs text-gray-600 mt-1">{sub}</p>}
    </motion.div>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [s, a] = await Promise.all([
        api.get("/auth/superadmin/stats"),
        api.get("/auth/superadmin/activity?limit=15"),
      ]);
      setStats(s.data);
      setActivity(a.data);
    } catch {}
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  const refresh = () => { setRefreshing(true); load(); };

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
    </div>
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Platform Overview</h1>
          <p className="text-gray-500 text-sm mt-0.5">Real-time snapshot of all organizations</p>
        </div>
        <button onClick={refresh}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-sm text-gray-300 transition-all">
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Organizations" value={stats?.total_orgs} icon={Building2}
          color={{ border: "border-white/8", icon: "text-violet-400 bg-violet-500/10 border-violet-500/20" }}
          sub={`+${stats?.new_orgs_7d} this week`} href="/admin/organizations" />
        <StatCard label="Active" value={stats?.active_orgs} icon={CheckCircle}
          color={{ border: "border-emerald-500/15", icon: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" }} />
        <StatCard label="Trial" value={stats?.trial_orgs} icon={Clock}
          color={{ border: "border-amber-500/15", icon: "text-amber-400 bg-amber-500/10 border-amber-500/20" }}
          sub={`${stats?.expired_orgs} expired`} />
        <StatCard label="Suspended" value={stats?.suspended_orgs} icon={XCircle}
          color={{ border: "border-red-500/15", icon: "text-red-400 bg-red-500/10 border-red-500/20" }} />
        <StatCard label="Total Users" value={stats?.total_users} icon={Users}
          color={{ border: "border-white/8", icon: "text-blue-400 bg-blue-500/10 border-blue-500/20" }}
          href="/admin/users" />
        <StatCard label="Sales Orders" value={stats?.total_orders} icon={BarChart3}
          color={{ border: "border-white/8", icon: "text-purple-400 bg-purple-500/10 border-purple-500/20" }} />
        <StatCard label="Invoices" value={stats?.total_invoices} icon={TrendingUp}
          color={{ border: "border-white/8", icon: "text-orange-400 bg-orange-500/10 border-orange-500/20" }} />
        <StatCard label="Demo Sessions" value={stats?.demo_orgs} icon={Zap}
          color={{ border: "border-white/8", icon: "text-pink-400 bg-pink-500/10 border-pink-500/20" }} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Signups chart */}
        <div className="lg:col-span-2 rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-bold text-white">New Signups</h2>
              <p className="text-xs text-gray-500 mt-0.5">Last 14 days</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-violet-400">{stats?.new_orgs_30d}</p>
              <p className="text-xs text-gray-500">last 30 days</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={stats?.recent_signups || []}>
              <defs>
                <linearGradient id="signupGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#101828" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#101828" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fill: "#4b5563", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#4b5563", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "#111120", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, fontSize: 12 }}
                labelStyle={{ color: "#9ca3af" }} itemStyle={{ color: "#98A2B3" }}
              />
              <Area type="monotone" dataKey="signups" stroke="#101828" strokeWidth={2} fill="url(#signupGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Activity feed */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-5">
            <Activity className="w-4 h-4 text-violet-400" />
            <h2 className="font-bold text-white">Live Activity</h2>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto">
            {activity.length === 0 && (
              <p className="text-gray-600 text-sm text-center py-8">No recent activity</p>
            )}
            {activity.map((e, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  e.type === "signup"
                    ? "bg-violet-500/10 border border-violet-500/20"
                    : "bg-blue-500/10 border border-blue-500/20"
                }`}>
                  {e.type === "signup"
                    ? <Building2 className="w-3.5 h-3.5 text-violet-400" />
                    : <Users className="w-3.5 h-3.5 text-blue-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{e.title}</p>
                  <p className="text-xs text-gray-500 truncate">{e.subtitle}</p>
                </div>
                <span className="text-xs text-gray-600 shrink-0">{e.time ? timeAgo(e.time) : "—"}</span>
              </div>
            ))}
          </div>
          <Link href="/admin/activity" className="mt-4 text-xs text-violet-400 hover:text-violet-300 text-center transition-colors">
            View all activity →
          </Link>
        </div>
      </div>
    </div>
  );
}
