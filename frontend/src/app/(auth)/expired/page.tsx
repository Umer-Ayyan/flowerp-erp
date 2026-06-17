"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Zap, Lock, ArrowRight, Check, Mail } from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    price: "$49",
    period: "/mo",
    features: ["Up to 5 users", "2 Warehouses", "Sales & Inventory", "Basic Reports"],
    highlight: false,
    cta: "Choose Starter",
  },
  {
    name: "Business",
    price: "$129",
    period: "/mo",
    features: ["Up to 25 users", "Unlimited Warehouses", "All Modules", "Advanced Analytics", "Priority Support"],
    highlight: true,
    cta: "Choose Business",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    features: ["Unlimited users", "Dedicated server", "Custom integrations", "SLA guarantee", "White label"],
    highlight: false,
    cta: "Contact Sales",
  },
];

export default function TrialExpiredPage() {
  return (
    <div className="min-h-screen bg-[#060612] text-white flex flex-col">
      {/* Grid bg */}
      <div className="fixed inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:52px_52px] pointer-events-none" />
      <motion.div className="fixed w-[600px] h-[600px] rounded-full blur-3xl opacity-[0.08] bg-violet-600 -top-40 -left-40 pointer-events-none"
        animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity }} />

      {/* Nav */}
      <div className="relative border-b border-white/5 px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-extrabold text-white">Flow<span className="text-violet-400">ERP</span></span>
        </div>
        <Link href="/login" className="text-sm text-gray-500 hover:text-gray-300 transition-colors">
          Sign in to another account
        </Link>
      </div>

      <div className="relative flex-1 flex flex-col items-center justify-center px-6 py-16">

        {/* Lock icon */}
        <motion.div
          initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="w-20 h-20 rounded-3xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6"
        >
          <Lock className="w-9 h-9 text-red-400" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold px-3 py-1.5 rounded-full mb-4">
            Trial Expired
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold mb-4">
            Your free trial has ended
          </h1>
          <p className="text-gray-400 text-lg max-w-lg mx-auto">
            Choose a plan to restore full access to your workspace, data, and team instantly.
            All your data is safe and waiting.
          </p>
        </motion.div>

        {/* Pricing cards */}
        <div className="grid md:grid-cols-3 gap-5 w-full max-w-4xl mb-12">
          {PLANS.map(({ name, price, period, features, highlight, cta }, i) => (
            <motion.div key={name}
              initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className={`relative rounded-2xl p-6 flex flex-col ${
                highlight
                  ? "bg-gradient-to-b from-violet-600/20 to-purple-900/10 border-2 border-violet-500/40"
                  : "bg-white/[0.03] border border-white/8"
              }`}
            >
              {highlight && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-[10px] font-bold px-3 py-1 rounded-full">
                  RECOMMENDED
                </div>
              )}
              <div className="mb-5">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">{name}</p>
                <div className="flex items-end gap-1">
                  <span className="text-4xl font-extrabold text-white">{price}</span>
                  {period && <span className="text-gray-500 text-sm mb-1">{period}</span>}
                </div>
              </div>
              <ul className="space-y-2.5 mb-6 flex-1">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-gray-400">
                    <Check className="w-4 h-4 text-violet-400 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => window.location.href = `mailto:teams@suvora.tech?subject=FlowERP ${name} Plan`}
                className={`w-full py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                  highlight
                    ? "bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-lg shadow-violet-500/25"
                    : "border border-white/10 hover:border-white/20 text-gray-300 hover:bg-white/5"
                }`}
              >
                {cta} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </div>

        {/* Contact */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="flex items-center gap-2 text-sm text-gray-600">
          <Mail className="w-4 h-4" />
          Questions? Email us at{" "}
          <a href="mailto:teams@suvora.tech" className="text-violet-400 hover:text-violet-300 transition-colors">
            teams@suvora.tech
          </a>
        </motion.div>
      </div>
    </div>
  );
}
