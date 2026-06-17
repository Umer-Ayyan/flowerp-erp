"use client";

import Link from "next/link";
import { Zap, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

export default function TermsPage() {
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

      <div className="relative max-w-3xl mx-auto px-6 py-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-bold px-3 py-1.5 rounded-full mb-4">
            Legal
          </div>
          <h1 className="text-4xl font-extrabold mb-2">Terms of Service</h1>
          <p className="text-gray-500 text-sm mb-12">Last updated: June 2026</p>

          <div className="space-y-10 text-gray-400 leading-relaxed">
            {[
              {
                title: "1. Acceptance of Terms",
                body: "By accessing or using FlowERP, you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using or accessing this platform.",
              },
              {
                title: "2. Use of the Platform",
                body: "FlowERP grants you a limited, non-exclusive, non-transferable license to use the platform for your internal business operations. You may not sublicense, resell, or redistribute the platform. You are responsible for maintaining the security of your account credentials.",
              },
              {
                title: "3. Free Trial",
                body: "New organizations receive a 14-day free trial with access to all features subject to plan limits (5 users, 2 warehouses). No credit card is required during the trial. At the end of the trial period, access will be restricted until a paid plan is selected.",
              },
              {
                title: "4. Subscription & Billing",
                body: "Paid plans are billed monthly or annually as selected. All fees are non-refundable except as required by law. We reserve the right to change pricing with 30 days' notice. Failure to pay may result in suspension of your account.",
              },
              {
                title: "5. Data Ownership",
                body: "You retain full ownership of all data you input into FlowERP. We do not claim any intellectual property rights over your data. You grant us a limited license to store and process your data solely to provide the service.",
              },
              {
                title: "6. Uptime & SLA",
                body: "We strive for 99.9% uptime but do not guarantee uninterrupted service. Scheduled maintenance windows will be communicated in advance. Enterprise plan customers receive SLA guarantees as specified in their contracts.",
              },
              {
                title: "7. Prohibited Activities",
                body: "You may not use FlowERP to engage in any unlawful activity, transmit malicious code, attempt to gain unauthorized access to systems, or interfere with the platform's operation. Violation may result in immediate account termination.",
              },
              {
                title: "8. Termination",
                body: "Either party may terminate the agreement at any time. Upon termination, your access will be revoked and your data will be available for export for 30 days, after which it will be permanently deleted.",
              },
              {
                title: "9. Limitation of Liability",
                body: "Suvora Tech shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the platform. Our total liability shall not exceed the amount paid by you in the 12 months preceding the claim.",
              },
              {
                title: "10. Governing Law",
                body: "These terms are governed by applicable laws. Any disputes shall be resolved through binding arbitration. Contact us at teams@suvora.tech for any legal inquiries.",
              },
            ].map(({ title, body }) => (
              <div key={title}>
                <h2 className="text-white font-bold text-lg mb-3">{title}</h2>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="border-t border-white/5 py-6 text-center text-xs text-gray-700">
        © 2026 Suvora Tech. All rights reserved.
      </div>
    </div>
  );
}
