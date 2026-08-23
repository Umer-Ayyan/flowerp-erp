"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, X, ShieldCheck } from "lucide-react";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Check if user has already given consent
    try {
      const consent = localStorage.getItem("flowerp_cookie_consent");
      if (!consent) {
        // Small delay for smooth appearance after initial page load
        const timer = setTimeout(() => setVisible(true), 800);
        return () => clearTimeout(timer);
      }
    } catch {
      // In case localStorage is blocked/unavailable
      setVisible(false);
    }
  }, []);

  const handleAccept = () => {
    try {
      localStorage.setItem("flowerp_cookie_consent", "accepted");
    } catch {}
    setVisible(false);
  };

  const handleEssential = () => {
    try {
      localStorage.setItem("flowerp_cookie_consent", "essential");
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie Consent Banner"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <div className="bg-[#0f0a1e]/95 backdrop-blur-xl border border-violet-500/25 rounded-2xl p-5 shadow-2xl shadow-violet-950/50 text-white">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center flex-shrink-0 text-violet-400">
              <Cookie className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-white">We value your privacy</h3>
              <p className="text-xs text-gray-400">Cookie & Data Preferences</p>
            </div>
          </div>
          <button
            onClick={handleEssential}
            aria-label="Close cookie banner"
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-gray-300 leading-relaxed mb-4">
          We use essential cookies for authentication and secure sessions, and optional analytics to improve your experience on FlowERP. Read our{" "}
          <Link
            href="/privacy"
            className="text-violet-400 hover:text-violet-300 underline font-medium underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            onClick={handleAccept}
            className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 active:scale-[0.98] transition shadow-lg shadow-violet-900/30 flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Accept All
          </button>
          <button
            onClick={handleEssential}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-gray-300 bg-white/5 hover:bg-white/10 border border-white/10 active:scale-[0.98] transition"
          >
            Essential Only
          </button>
        </div>
      </div>
    </div>
  );
}
