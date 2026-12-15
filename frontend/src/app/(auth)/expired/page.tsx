"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Zap, Lock, ArrowRight, Check, Mail, Copy, CheckCircle, Smartphone, Building2, MessageCircle } from "lucide-react";
import { useState } from "react";

const PLANS = [
  {
    name: "Starter",
    price: "PKR 4,999",
    period: "/mo",
    usd: "~$18/mo",
    features: ["5 users", "2 Warehouses", "Sales & Inventory", "Basic Reports", "Email support"],
    highlight: false,
    cta: "Choose Starter",
  },
  {
    name: "Business",
    price: "PKR 12,999",
    period: "/mo",
    usd: "~$46/mo",
    features: ["25 users", "Unlimited Warehouses", "All Modules incl. FF", "Advanced Reports", "Priority Support", "WhatsApp support"],
    highlight: true,
    cta: "Choose Business",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    usd: "",
    features: ["Unlimited users", "Dedicated server", "Custom integrations", "SLA guarantee", "On-site training"],
    highlight: false,
    cta: "Contact Sales",
  },
];

const PAYMENT_METHODS = [
  {
    id: "easypaisa",
    icon: "💚",
    name: "Easypaisa",
    badge: "Instant",
    badgeColor: "bg-green-500/20 text-green-400 border-green-500/30",
    fields: [
      { label: "Mobile Number", value: "0302-1234790", copy: "03021234790" },
      { label: "Account Name", value: "Muhammad Umer", copy: "Muhammad Umer" },
    ],
  },
  {
    id: "ubl",
    icon: "🏦",
    name: "UBL Bank Transfer",
    badge: "1-2 days",
    badgeColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    fields: [
      { label: "Account Title", value: "Muhammad Umer", copy: "Muhammad Umer" },
      { label: "Account Number", value: "1636333947229", copy: "1636333947229" },
      { label: "Bank", value: "United Bank Limited (UBL)", copy: "UBL" },
    ],
  },
];

function CopyField({ label, value, copy }: { label: string; value: string; copy: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(copy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
      <div>
        <p className="text-[10px] text-gray-500 uppercase tracking-wider">{label}</p>
        <p className="text-sm font-semibold text-white mt-0.5">{value}</p>
      </div>
      <button onClick={handleCopy}
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-violet-400 transition-colors px-2 py-1 rounded-lg hover:bg-violet-500/10">
        {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
}

export default function TrialExpiredPage() {
  const [selectedMethod, setSelectedMethod] = useState("easypaisa");
  const method = PAYMENT_METHODS.find(m => m.id === selectedMethod)!;

  return (
    <div className="min-h-screen bg-[#060612] text-white flex flex-col">
      {/* Background */}
      <div className="fixed inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:52px_52px] pointer-events-none" />
      <motion.div className="fixed w-[600px] h-[600px] rounded-full blur-3xl opacity-[0.07] bg-violet-600 -top-40 -left-40 pointer-events-none"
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

      <div className="relative flex-1 flex flex-col items-center px-6 py-12">

        {/* Header */}
        <motion.div initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="w-16 h-16 rounded-3xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-5">
          <Lock className="w-7 h-7 text-red-400" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold px-3 py-1.5 rounded-full mb-3">
            Trial Expired
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">Your free trial has ended</h1>
          <p className="text-gray-400 max-w-lg mx-auto">
            Choose a plan below and pay via Easypaisa or bank transfer. Your data is safe — access restores within minutes of payment confirmation.
          </p>
        </motion.div>

        {/* Plans */}
        <div className="grid md:grid-cols-3 gap-4 w-full max-w-4xl mb-10">
          {PLANS.map(({ name, price, period, usd, features, highlight, cta }, i) => (
            <motion.div key={name}
              initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.08 }}
              className={`relative rounded-2xl p-5 flex flex-col ${
                highlight
                  ? "bg-gradient-to-b from-violet-600/20 to-purple-900/10 border-2 border-violet-500/40"
                  : "bg-white/[0.03] border border-white/8"
              }`}>
              {highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-[10px] font-bold px-3 py-1 rounded-full">
                  MOST POPULAR
                </div>
              )}
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">{name}</p>
              <div className="mb-1">
                <span className="text-3xl font-extrabold text-white">{price}</span>
                {period && <span className="text-gray-500 text-xs ml-1">{period}</span>}
              </div>
              {usd && <p className="text-[11px] text-gray-600 mb-4">{usd}</p>}
              <ul className="space-y-2 mb-5 flex-1">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-xs text-gray-400">
                    <Check className="w-3.5 h-3.5 text-violet-400 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <a href={`https://wa.me/923021234790?text=Hi%2C%20I%20want%20to%20upgrade%20to%20FlowERP%20${name}%20plan%20(${price}%2Fmo)`}
                target="_blank" rel="noopener noreferrer"
                className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                  highlight
                    ? "bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-lg shadow-violet-500/25"
                    : "border border-white/10 hover:border-white/20 text-gray-300 hover:bg-white/5"
                }`}>
                {cta} <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </motion.div>
          ))}
        </div>

        {/* Payment Instructions */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="w-full max-w-2xl">
          <div className="rounded-2xl border border-white/8 bg-white/[0.02] overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/5">
              <h2 className="font-bold text-white text-sm">How to Pay</h2>
              <p className="text-xs text-gray-500 mt-0.5">Send payment to any of these methods, then WhatsApp us the screenshot</p>
            </div>

            {/* Method tabs */}
            <div className="flex border-b border-white/5">
              {PAYMENT_METHODS.map(m => (
                <button key={m.id} onClick={() => setSelectedMethod(m.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors ${
                    selectedMethod === m.id
                      ? "bg-violet-500/10 text-violet-300 border-b-2 border-violet-500"
                      : "text-gray-500 hover:text-gray-300"
                  }`}>
                  <span>{m.icon}</span>
                  {m.name}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${m.badgeColor}`}>
                    {m.badge}
                  </span>
                </button>
              ))}
            </div>

            {/* Fields */}
            <div className="px-5 py-4">
              {method.fields.map(f => (
                <CopyField key={f.label} {...f} />
              ))}
            </div>

            {/* Steps */}
            <div className="px-5 pb-5">
              <div className="bg-white/[0.03] rounded-xl p-4">
                <p className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">Steps</p>
                <ol className="space-y-2">
                  {[
                    `Send payment to the ${method.name} details above`,
                    "Take a screenshot of the transaction",
                    "WhatsApp us the screenshot with your registered email",
                    "Access restored within 15 minutes ✅",
                  ].map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-gray-400">
                      <span className="w-5 h-5 rounded-full bg-violet-500/20 text-violet-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Contact */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}
          className="flex flex-wrap items-center justify-center gap-4 mt-8 text-sm text-gray-600">
          <a href="https://wa.me/923021234790" target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 hover:text-green-400 transition-colors">
            <MessageCircle className="w-4 h-4" /> WhatsApp: 0302-1234790
          </a>
          <span className="text-gray-700">•</span>
          <a href="mailto:hello@codelabs.space"
            className="flex items-center gap-2 hover:text-violet-400 transition-colors">
            <Mail className="w-4 h-4" /> hello@codelabs.space
          </a>
        </motion.div>

      </div>
    </div>
  );
}
