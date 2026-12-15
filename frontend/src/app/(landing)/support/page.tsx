"use client";

import Link from "next/link";
import { Zap, ArrowLeft, Mail, MessageCircle, BookOpen, Clock } from "lucide-react";
import { motion } from "framer-motion";

const FAQS = [
  {
    q: "How do I add team members?",
    a: "Go to Dashboard → Settings → Users → Add User. Enter their name, email, and assign a role. They'll receive a login invite automatically.",
  },
  {
    q: "What happens when my trial expires?",
    a: "After 14 days, your account is locked and no data is deleted. Simply choose a plan to restore full access instantly, all your data remains safe.",
  },
  {
    q: "How do I add a warehouse?",
    a: "Go to Inventory → Warehouses → Add Warehouse. Trial accounts support up to 2 warehouses. Upgrade to Business or Enterprise for unlimited warehouses.",
  },
  {
    q: "Can I export my data?",
    a: "Yes. Most modules have an Export button that downloads data as CSV or Excel. For a full data export, contact hello@codelabs.space.",
  },
  {
    q: "How do I download an invoice as PDF?",
    a: "Open any invoice → click the Download button in the top right. The PDF will be generated and downloaded automatically.",
  },
  {
    q: "How do I upgrade my plan?",
    a: "Contact us at hello@codelabs.space with your organization name and the plan you'd like. We'll get you upgraded within 24 hours.",
  },
];

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-[#060612] text-white">
      <div className="fixed inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:52px_52px] pointer-events-none" />

      {/* Nav */}
      <div className="relative border-b border-white/5 px-8 h-14 flex items-center justify-between">
        <Link href="/home" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-extrabold text-white">Flow<span className="text-violet-400">ERP</span></span>
        </Link>
        <Link href="/home" className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
      </div>

      <div className="relative max-w-4xl mx-auto px-6 py-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-bold px-3 py-1.5 rounded-full mb-4">
            Support
          </div>
          <h1 className="text-4xl font-extrabold mb-3">How can we help?</h1>
          <p className="text-gray-400 text-lg mb-14">Get in touch or find answers to common questions below.</p>

          {/* Contact cards */}
          <div className="grid sm:grid-cols-3 gap-4 mb-16">
            {[
              {
                icon: Mail,
                title: "Email Support",
                desc: "Get a response within 24 hours",
                action: "hello@codelabs.space",
                href: "mailto:hello@codelabs.space",
                color: "text-violet-400 bg-violet-500/10 border-violet-500/20",
              },
              {
                icon: Clock,
                title: "Response Time",
                desc: "We typically respond in",
                action: "< 24 hours",
                href: null,
                color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
              },
              {
                icon: BookOpen,
                title: "Enterprise",
                desc: "Need priority support or custom setup?",
                action: "Contact Sales",
                href: "mailto:hello@codelabs.space?subject=Enterprise Inquiry",
                color: "text-orange-400 bg-orange-500/10 border-orange-500/20",
              },
            ].map(({ icon: Icon, title, desc, action, href, color }) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="rounded-2xl border border-white/8 bg-white/[0.03] p-6"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border mb-4 ${color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <p className="font-bold text-white mb-1">{title}</p>
                <p className="text-gray-500 text-sm mb-3">{desc}</p>
                {href ? (
                  <a href={href} className="text-sm font-semibold text-violet-400 hover:text-violet-300 transition-colors">{action}</a>
                ) : (
                  <span className="text-sm font-semibold text-emerald-400">{action}</span>
                )}
              </motion.div>
            ))}
          </div>

          {/* FAQs */}
          <h2 className="text-2xl font-bold mb-8">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {FAQS.map(({ q, a }, i) => (
              <motion.div
                key={q}
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                className="rounded-2xl border border-white/8 bg-white/[0.03] p-6"
              >
                <p className="font-semibold text-white mb-2">{q}</p>
                <p className="text-gray-400 text-sm leading-relaxed">{a}</p>
              </motion.div>
            ))}
          </div>

          {/* Bottom CTA */}
          <div className="mt-14 text-center rounded-2xl border border-violet-500/20 bg-violet-500/5 p-10">
            <MessageCircle className="w-8 h-8 text-violet-400 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">Still need help?</h3>
            <p className="text-gray-400 text-sm mb-6">Our team is ready to assist you with any questions or issues.</p>
            <a
              href="mailto:hello@codelabs.space"
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-semibold text-sm transition-all duration-200"
            >
              <Mail className="w-4 h-4" /> Email Us
            </a>
          </div>
        </motion.div>
      </div>

      <div className="border-t border-white/5 py-6 text-center text-xs text-gray-700">
        © 2026 CodeLabs. All rights reserved.
      </div>
    </div>
  );
}
