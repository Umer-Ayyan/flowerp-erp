"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { Activity, Building2, Users, RefreshCw } from "lucide-react";

interface ActivityEvent {
  type: string; title: string; subtitle: string; time: string;
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/auth/superadmin/activity?limit=50");
      setEvents(data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Platform Activity</h1>
          <p className="text-gray-500 text-sm mt-0.5">Recent signups and logins</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-sm text-gray-300 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/[0.025] border border-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((e, i) => (
            <motion.div key={i}
              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
              className="flex items-center gap-4 p-4 rounded-2xl border border-white/5 bg-white/[0.025] hover:bg-white/[0.04] transition-all">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                e.type === "signup"
                  ? "bg-violet-500/10 border-violet-500/20"
                  : "bg-blue-500/10 border-blue-500/20"
              }`}>
                {e.type === "signup"
                  ? <Building2 className="w-5 h-5 text-violet-400" />
                  : <Users className="w-5 h-5 text-blue-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">{e.title}</p>
                <p className="text-xs text-gray-500">{e.subtitle}</p>
              </div>
              <div className="text-right shrink-0">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                  e.type === "signup"
                    ? "text-violet-400 bg-violet-500/10 border-violet-500/20"
                    : "text-blue-400 bg-blue-500/10 border-blue-500/20"
                }`}>
                  {e.type === "signup" ? "New Signup" : "Login"}
                </span>
                <p className="text-xs text-gray-600 mt-1">{e.time ? timeAgo(e.time) : "—"}</p>
              </div>
            </motion.div>
          ))}
          {events.length === 0 && <p className="text-center py-16 text-gray-600">No activity yet</p>}
        </div>
      )}
    </div>
  );
}
