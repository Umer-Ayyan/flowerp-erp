"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import Link from "next/link";

interface TrialStatus {
  plan: string;
  trial_days_left: number;
  is_trial_expired: boolean;
  is_demo: boolean;
}

export function TrialBanner() {
  const [status, setStatus] = useState<TrialStatus | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    api.get("/auth/trial-status")
      .then(r => setStatus(r.data))
      .catch(() => {});
  }, []);

  if (!status || dismissed) return null;

  // Demo sessions — small chip only
  if (status.is_demo) {
    return (
      <div className="bg-blue-500/10 border-b border-blue-500/20 px-6 py-1.5 flex items-center justify-between text-xs">
        <span className="text-blue-400 font-medium">
          🎮 Demo session — data resets when you leave
        </span>
        <Link href="/" className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1">
          Get full access <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  // Paid plan — no banner
  if (status.plan !== "trial") return null;

  // Trial expired
  if (status.is_trial_expired) {
    return (
      <div className="bg-red-500/10 border-b border-red-500/30 px-6 py-2 flex items-center justify-between text-xs">
        <span className="text-red-400 font-semibold">
          ⚠️ Your 14-day trial has expired. Upgrade from PKR 4,999/mo to continue.
        </span>
        <Link href="/expired"
          className="flex items-center gap-1 bg-red-500 hover:bg-red-600 text-white font-bold px-3 py-1.5 rounded-lg transition-colors">
          Upgrade Now <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  // Trial active — show days left
  const days = status.trial_days_left;
  const urgent = days <= 3;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        className={`border-b px-6 py-2 flex items-center justify-between text-xs ${
          urgent
            ? "bg-orange-500/10 border-orange-500/20"
            : "bg-violet-500/10 border-violet-500/15"
        }`}
      >
        <div className="flex items-center gap-2">
          <Sparkles className={`w-3.5 h-3.5 ${urgent ? "text-orange-400" : "text-violet-400"}`} />
          <span className={urgent ? "text-orange-300" : "text-violet-300"}>
            <span className="font-bold">{days} day{days !== 1 ? "s" : ""}</span> left in your free trial
            {urgent && " — upgrade soon to avoid interruption"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/#pricing"
            className={`flex items-center gap-1 font-bold px-3 py-1 rounded-lg transition-colors ${
              urgent
                ? "bg-orange-500 hover:bg-orange-600 text-white"
                : "text-violet-400 hover:text-violet-300 border border-violet-500/30 hover:border-violet-400/50 px-3 py-1 rounded-lg"
            }`}>
            Upgrade <ArrowRight className="w-3 h-3" />
          </Link>
          {!urgent && (
            <button onClick={() => setDismissed(true)} className="text-gray-600 hover:text-gray-400 transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
