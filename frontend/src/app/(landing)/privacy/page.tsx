"use client";

import Link from "next/link";
import { Zap, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

export default function PrivacyPage() {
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
          <h1 className="text-4xl font-extrabold mb-2">Privacy Policy</h1>
          <p className="text-gray-500 text-sm mb-12">Last updated: June 2026</p>

          <div className="space-y-10 text-gray-300 leading-relaxed">
            {[
              {
                title: "1. Information We Collect",
                body: "We collect information you provide directly to us, such as when you create an account, register your organization, or contact us for support. This includes your name, email address, company name, and billing information. We also collect usage data such as features accessed, pages visited, and actions performed within the platform.",
              },
              {
                title: "2. How We Use Your Information",
                body: "We use the information we collect to provide, maintain, and improve our services; process transactions; send technical notices and support messages; respond to your comments and questions; and send you information about products, services, and events — only where you have given consent.",
              },
              {
                title: "3. Data Storage & Security",
                body: "Your data is stored on secure servers with industry-standard encryption (AES-256 at rest, TLS 1.2+ in transit). We implement strict access controls, regular security audits, and automated backups. Each organization's data is logically isolated in a multi-tenant architecture.",
              },
              {
                title: "4. Data Sharing",
                body: "We do not sell, trade, or rent your personal information to third parties. We may share data with trusted service providers who assist us in operating our platform (e.g., cloud infrastructure, email delivery), subject to strict confidentiality agreements.",
              },
              {
                title: "5. Data Retention",
                body: "We retain your data for as long as your account is active or as needed to provide services. Upon account termination, we will delete or anonymize your data within 30 days, unless required by law to retain it longer.",
              },
              {
                title: "6. Your Rights",
                body: "You have the right to access, correct, or delete your personal data at any time. You may also request a full export of your organization's data. To exercise any of these rights, contact us at hello@codelabs.space.",
              },
              {
                title: "7. Cookies",
                body: "We use cookies and similar tracking technologies to maintain your session, remember your preferences, and understand how our platform is used. You can control cookies through your browser settings, though disabling them may affect platform functionality.",
              },
              {
                title: "8. Changes to This Policy",
                body: "We may update this Privacy Policy from time to time. We will notify you of any material changes by email or through a prominent notice on our platform. Your continued use of FlowERP after such changes constitutes acceptance of the updated policy.",
              },
              {
                title: "9. Contact Us",
                body: "If you have any questions about this Privacy Policy or our data practices, please contact us at hello@codelabs.space or write to: CodeLabs, Privacy Team.",
              },
            ].map(({ title, body }) => (
              <div key={title}>
                <h2 className="text-white font-bold text-lg mb-3">{title}</h2>
                <p className="text-gray-400">{body}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="border-t border-white/5 py-6 text-center text-xs text-gray-700">
        © 2026 CodeLabs. All rights reserved.
      </div>
    </div>
  );
}
