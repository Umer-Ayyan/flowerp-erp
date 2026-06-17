"use client";

import { motion } from "framer-motion";
import { FileText, Clock, Wrench } from "lucide-react";

const COMING_FEATURES = [
  { icon: "📋", title: "Customs Declarations", desc: "Create and track import/export declarations" },
  { icon: "🔍", title: "HS Code Lookup", desc: "Search harmonized system codes for any product" },
  { icon: "📄", title: "Document Management", desc: "Bill of Lading, Packing Lists, Certificates of Origin" },
  { icon: "⚡", title: "Clearance Tracking", desc: "Real-time customs clearance status updates" },
  { icon: "🧾", title: "Duty Calculator", desc: "Estimate customs duties and taxes by HS code" },
  { icon: "🌐", title: "Multi-country Rules", desc: "Country-specific customs rules and requirements" },
];

export default function CustomsPage() {
  return (
    <div className="p-6 flex flex-col items-center justify-center min-h-[70vh] text-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
          style={{ background: "linear-gradient(135deg, #10b98120, #059669)" }}>
          <FileText className="w-8 h-8 text-emerald-400" />
        </div>

        <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold px-3 py-1.5 rounded-full mb-4">
          <Wrench className="w-3 h-3" /> Coming Soon
        </div>

        <h1 className="text-3xl font-extrabold text-white mb-3">Customs Management</h1>
        <p className="text-gray-500 leading-relaxed mb-10">
          Full customs clearance workflow is under development.
          This module will handle declarations, HS code lookups, duty calculations, and document management.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
          {COMING_FEATURES.map(({ icon, title, desc }) => (
            <motion.div key={title} whileHover={{ y: -2 }}
              className="rounded-xl border border-white/[0.07] p-4"
              style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="text-2xl mb-2">{icon}</div>
              <p className="text-sm font-semibold text-white mb-1">{title}</p>
              <p className="text-xs text-gray-600">{desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-600">
          <Clock className="w-3.5 h-3.5" />
          Estimated availability: Q3 2026
        </div>
      </motion.div>
    </div>
  );
}
