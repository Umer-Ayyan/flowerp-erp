"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { Shield, Eye, EyeOff, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import Cookies from "js-cookie";

const ADMIN_SECRET = "flowerp-admin-2026";
const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const key = searchParams.get("key");
    const saved = Cookies.get("admin_key");
    if (key === ADMIN_SECRET) {
      Cookies.set("admin_key", ADMIN_SECRET, { expires: 0.33, secure: true, sameSite: "strict" });
      setAuthorized(true);
    } else if (saved === ADMIN_SECRET) {
      setAuthorized(true);
    }
    // else: show nothing (blank/404-like)
  }, [searchParams]);

  if (!authorized) return null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/admin-login", { email, password });

      // Store tokens
      Cookies.set("access_token", data.access_token, { expires: 1, secure: isSecure, sameSite: "lax" });
      Cookies.set("refresh_token", data.refresh_token, { expires: 30, secure: isSecure, sameSite: "lax" });
      Cookies.set("is_platform_admin", "true", { expires: 1, sameSite: "lax" });

      // Set user in store
      const { useAuthStore } = await import("@/store/auth.store");
      useAuthStore.setState({ user: data.user, isAuthenticated: true });

      router.replace("/admin");
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Invalid credentials";
      toast.error(msg === "Access denied" ? "Access denied. Platform admin only." : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#060612]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:52px_52px]" />

      <motion.div className="relative w-full max-w-sm px-8"
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

        <div className="flex flex-col items-center mb-10">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-violet-500/30"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #4c1d95)' }}>
            <Shield className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Admin Console</h1>
          <p className="text-gray-600 text-sm mt-1">Platform administrator access only</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="admin@company.com" required
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Password</label>
            <div className="relative">
              <input type={showPass ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••" required
                className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 pr-11 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all" />
              <button type="button" onClick={() => setShowPass(p => !p)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400">
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <motion.button type="submit" disabled={loading}
            whileHover={{ scale: loading ? 1 : 1.02 }} whileTap={{ scale: loading ? 1 : 0.98 }}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition-all mt-2"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #4c1d95)' }}>
            {loading ? "Signing in…" : <> Sign In <ArrowRight className="w-4 h-4" /></>}
          </motion.button>
        </form>

        <p className="text-center text-xs text-gray-700 mt-8">
          Not an admin?{" "}
          <a href="/login" className="text-violet-500 hover:text-violet-400 transition-colors">Go to app login</a>
        </p>
      </motion.div>
    </div>
  );
}
