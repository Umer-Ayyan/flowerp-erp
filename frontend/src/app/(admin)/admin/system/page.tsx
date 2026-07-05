"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { Trash2, RefreshCw, Shield, Database, AlertTriangle, CheckCircle, Zap } from "lucide-react";

export default function SystemPage() {
  const [cleaning, setCleaning] = useState(false);
  const [cleanResult, setCleanResult] = useState<{ deleted: number } | null>(null);
  const [cleaningTest, setCleaningTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    deleted: number;
    remaining_count?: number;
    remaining?: { slug: string; org_email: string | null; owner_email: string | null; is_demo: boolean }[];
  } | null>(null);

  const cleanupDemo = async () => {
    setCleaning(true);
    try {
      const { data } = await api.post("/auth/superadmin/cleanup-demo");
      setCleanResult(data);
      toast.success(data.message);
    } catch { toast.error("Cleanup failed"); }
    setCleaning(false);
  };

  const cleanupTestOrgs = async () => {
    setCleaningTest(true);
    try {
      const { data } = await api.post("/auth/superadmin/cleanup-test-orgs");
      setTestResult(data);
      toast.success(data.message);
    } catch { toast.error("Test cleanup failed"); }
    setCleaningTest(false);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">System</h1>
        <p className="text-gray-500 text-sm mt-0.5">Platform maintenance and configuration</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {/* Demo Cleanup */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-4">
            <Trash2 className="w-5 h-5 text-orange-400" />
          </div>
          <h3 className="font-bold text-white mb-1">Demo Cleanup</h3>
          <p className="text-sm text-gray-500 mb-5">Remove demo organizations older than 2 hours to free up database space.</p>
          {cleanResult && (
            <div className="mb-4 flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle className="w-4 h-4" /> Removed {cleanResult.deleted} demo organizations
            </div>
          )}
          <button onClick={cleanupDemo} disabled={cleaning}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 text-sm font-semibold hover:bg-orange-500/20 transition-all disabled:opacity-60">
            <RefreshCw className={`w-4 h-4 ${cleaning ? "animate-spin" : ""}`} />
            {cleaning ? "Cleaning..." : "Run Cleanup"}
          </button>
        </div>

        {/* Test Org Cleanup */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4">
            <Trash2 className="w-5 h-5 text-rose-400" />
          </div>
          <h3 className="font-bold text-white mb-1">Test Org Cleanup</h3>
          <p className="text-sm text-gray-500 mb-5">Remove QA/test organizations (@flowerp-test.dev users, qa-reg-* slugs) left by automated test runs.</p>
          {testResult && (
            <div className="mb-4 space-y-2">
              <div className="flex items-center gap-2 text-sm text-emerald-400">
                <CheckCircle className="w-4 h-4" /> Removed {testResult.deleted} · {testResult.remaining_count ?? 0} live orgs remain
              </div>
              {testResult.remaining && testResult.remaining.length > 0 && (
                <div className="max-h-56 overflow-auto rounded-lg border border-white/8 bg-black/20 p-2 text-[11px] font-mono">
                  {testResult.remaining.map((o) => (
                    <div key={o.slug} className="flex justify-between gap-2 py-0.5 border-b border-white/5 last:border-0">
                      <span className="text-violet-300">{o.slug}{o.is_demo ? " (demo)" : ""}</span>
                      <span className="text-gray-500 truncate">{o.owner_email || o.org_email || "—"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <button onClick={cleanupTestOrgs} disabled={cleaningTest}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm font-semibold hover:bg-rose-500/20 transition-all disabled:opacity-60">
            <RefreshCw className={`w-4 h-4 ${cleaningTest ? "animate-spin" : ""}`} />
            {cleaningTest ? "Cleaning..." : "Run Test Cleanup"}
          </button>
        </div>

        {/* Platform Info */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-4">
            <Database className="w-5 h-5 text-violet-400" />
          </div>
          <h3 className="font-bold text-white mb-1">Platform Info</h3>
          <p className="text-sm text-gray-500 mb-5">Current environment and version details.</p>
          <div className="space-y-2 text-sm">
            {[
              { label: "App", value: "FlowERP" },
              { label: "Version", value: "v1.0" },
              { label: "Backend", value: process.env.NEXT_PUBLIC_API_URL || "localhost:8000" },
              { label: "Environment", value: process.env.NODE_ENV || "development" },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-gray-500">{label}</span>
                <span className="text-white font-medium font-mono text-xs">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Security */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-4">
            <Shield className="w-5 h-5 text-emerald-400" />
          </div>
          <h3 className="font-bold text-white mb-1">Security</h3>
          <p className="text-sm text-gray-500 mb-4">Active security measures on the platform.</p>
          <div className="space-y-2">
            {[
              "JWT Auth with refresh tokens",
              "Trial paywall middleware",
              "Per-org data isolation",
              "Plan-based rate limits",
              "Superadmin-only endpoints",
            ].map(item => (
              <div key={item} className="flex items-center gap-2 text-sm text-gray-300">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Danger Zone */}
        <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.03] p-6">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
          <h3 className="font-bold text-white mb-1">Danger Zone</h3>
          <p className="text-sm text-gray-500 mb-5">Destructive operations. Proceed with caution.</p>
          <div className="space-y-3 text-sm text-gray-600">
            <p>• To delete an organization permanently, go to <span className="text-gray-400">Organizations → Select Org → Delete</span></p>
            <p>• To revoke user access, go to <span className="text-gray-400">Organizations → Select Org → Lock User</span></p>
            <p>• To suspend all access, use <span className="text-gray-400">Suspend</span> on the organization</p>
          </div>
        </div>
      </div>
    </div>
  );
}
