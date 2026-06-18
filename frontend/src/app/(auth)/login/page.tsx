"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/auth.store";
import {
  Zap, Eye, EyeOff, ArrowRight, ArrowLeft,
  BarChart3, Package, Users, CreditCard, Truck, ShoppingCart, Shield
} from "lucide-react";
import { apiClient } from "@/lib/api-client";

const loginSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(1, "Password required"),
});
type LoginForm = z.infer<typeof loginSchema>;

const forgotSchema = z.object({
  email: z.string().email("Valid email required"),
});
const resetSchema = z.object({
  otp: z.string().length(6, "Enter 6-digit code"),
  new_password: z.string().min(8, "At least 8 characters"),
});

const MODULES = [
  { icon: ShoppingCart, label: "Sales & Orders" },
  { icon: Package,      label: "Inventory" },
  { icon: Truck,        label: "Distribution" },
  { icon: CreditCard,   label: "Finance" },
  { icon: Users,        label: "HR & Payroll" },
  { icon: BarChart3,    label: "Analytics" },
];

type Screen = "login" | "forgot" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [screen, setScreen] = useState<Screen>("login");
  const [resetEmail, setResetEmail] = useState("");

  const loginForm = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const forgotForm = useForm<{ email: string }>({ resolver: zodResolver(forgotSchema) });
  const resetForm = useForm<{ otp: string; new_password: string }>({ resolver: zodResolver(resetSchema) });

  const onLogin = async (data: LoginForm) => {
    setLoading(true);
    try {
      await login(data.email, data.password);
      router.push("/dashboard");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const onForgot = async (data: { email: string }) => {
    setLoading(true);
    try {
      await apiClient.post("/auth/forgot-password", { email: data.email });
      setResetEmail(data.email);
      toast.success("Reset code sent to your email!");
      setScreen("reset");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const onReset = async (data: { otp: string; new_password: string }) => {
    setLoading(true);
    try {
      await apiClient.post("/auth/reset-password", {
        email: resetEmail,
        otp: data.otp,
        new_password: data.new_password,
      });
      toast.success("Password reset! Please login.");
      setScreen("login");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Invalid or expired code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#060612]">

      {/* ── Left Panel ── */}
      <div className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-14 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.04)_1px,transparent_1px)] bg-[size:52px_52px]" />
        <motion.div className="absolute w-[500px] h-[500px] rounded-full blur-3xl opacity-[0.12] bg-violet-600 -top-40 -left-20 pointer-events-none"
          animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 7, repeat: Infinity }} />
        <motion.div className="absolute w-[300px] h-[300px] rounded-full blur-3xl opacity-[0.08] bg-blue-500 bottom-20 right-0 pointer-events-none"
          animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 9, repeat: Infinity, delay: 2 }} />

        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg shadow-violet-500/30"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-white font-extrabold text-xl tracking-tight">Flow<span className="text-violet-400">ERP</span></span>
            <p className="text-[10px] text-gray-600 uppercase tracking-widest font-semibold">Enterprise Suite</p>
          </div>
        </motion.div>

        <motion.div className="relative"
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}>
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
            <Shield className="w-3 h-3" /> Secure Enterprise Login
          </div>
          <h1 className="text-5xl font-extrabold text-white leading-tight mb-5">
            One Platform.<br />
            <span className="bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent">
              Every Department.
            </span>
          </h1>
          <p className="text-gray-400 text-base leading-relaxed mb-10 max-w-md">
            Connect sales, inventory, finance, HR, and distribution in a single unified system —
            designed for teams that move fast.
          </p>
          <div className="flex flex-wrap gap-2">
            {MODULES.map(({ icon: Icon, label }, i) => (
              <motion.div key={label}
                initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 + i * 0.07 }}
                className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.07] rounded-xl px-3 py-2 text-xs text-gray-400 font-medium hover:border-violet-500/30 hover:text-violet-300 transition-all duration-200">
                <Icon className="w-3.5 h-3.5 text-violet-400" />
                {label}
              </motion.div>
            ))}
          </div>
        </motion.div>

        <p className="relative text-gray-700 text-xs">© 2026 Suvora Tech · All rights reserved</p>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative">
        <div className="absolute inset-0 bg-[#09091f]" />

        <motion.div className="relative w-full max-w-md"
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>

          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-10 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="font-extrabold text-white text-lg">Flow<span className="text-violet-400">ERP</span></span>
          </div>

          <AnimatePresence mode="wait">

            {/* ── LOGIN ── */}
            {screen === "login" && (
              <motion.div key="login" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <div className="mb-8">
                  <h2 className="text-3xl font-extrabold text-white mb-1.5">Welcome back</h2>
                  <p className="text-gray-500 text-sm">Sign in to access your workspace</p>
                </div>

                <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Email Address</label>
                    <input {...loginForm.register("email")} type="email" placeholder="admin@company.com"
                      className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 focus:bg-white/[0.06] transition-all" />
                    {loginForm.formState.errors.email && <p className="text-red-400 text-xs mt-1.5">{loginForm.formState.errors.email.message}</p>}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest">Password</label>
                      <button type="button" onClick={() => setScreen("forgot")}
                        className="text-xs text-violet-400 hover:text-violet-300 transition-colors font-medium">
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input {...loginForm.register("password")} type={showPass ? "text" : "password"} placeholder="••••••••••"
                        className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 pr-11 py-3 text-sm focus:outline-none focus:border-violet-500/60 focus:bg-white/[0.06] transition-all" />
                      <button type="button" onClick={() => setShowPass(p => !p)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400 transition-colors">
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && <p className="text-red-400 text-xs mt-1.5">{loginForm.formState.errors.password.message}</p>}
                  </div>

                  <motion.button type="submit" disabled={loading}
                    whileHover={{ scale: loading ? 1 : 1.02 }} whileTap={{ scale: loading ? 1 : 0.98 }}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl text-sm font-bold text-white shadow-xl shadow-violet-500/20 disabled:opacity-60 transition-all mt-2"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)' }}>
                    {loading ? (
                      <><svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>Signing in…</>
                    ) : (<>Sign In <ArrowRight className="w-4 h-4" /></>)}
                  </motion.button>
                </form>

                <div className="mt-6 p-4 rounded-2xl border border-violet-500/15 bg-violet-500/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-violet-300 mb-0.5">Want to explore first?</p>
                      <p className="text-xs text-gray-600">Launch a sandboxed demo — no account needed</p>
                    </div>
                    <Link href="/demo"
                      className="flex items-center gap-1.5 text-xs font-semibold text-violet-400 hover:text-violet-300 border border-violet-500/30 hover:border-violet-400/50 px-3 py-2 rounded-xl transition-all whitespace-nowrap">
                      Try Demo <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                <p className="text-center text-xs text-gray-700 mt-6">
                  Don&apos;t have an account?{' '}
                  <Link href="/register" className="text-violet-400 hover:text-violet-300 transition-colors font-medium">
                    Create account
                  </Link>
                </p>
              </motion.div>
            )}

            {/* ── FORGOT PASSWORD ── */}
            {screen === "forgot" && (
              <motion.div key="forgot" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <button onClick={() => setScreen("login")} className="flex items-center gap-1.5 text-gray-500 hover:text-gray-300 text-xs mb-8 transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to login
                </button>
                <div className="mb-8">
                  <h2 className="text-3xl font-extrabold text-white mb-1.5">Forgot password?</h2>
                  <p className="text-gray-500 text-sm">Enter your email — we'll send a 6-digit reset code</p>
                </div>

                <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Email Address</label>
                    <input {...forgotForm.register("email")} type="email" placeholder="admin@company.com"
                      className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 focus:bg-white/[0.06] transition-all" />
                    {forgotForm.formState.errors.email && <p className="text-red-400 text-xs mt-1.5">{forgotForm.formState.errors.email.message}</p>}
                  </div>

                  <motion.button type="submit" disabled={loading}
                    whileHover={{ scale: loading ? 1 : 1.02 }} whileTap={{ scale: loading ? 1 : 0.98 }}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition-all"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)' }}>
                    {loading ? "Sending…" : <> Send Reset Code <ArrowRight className="w-4 h-4" /></>}
                  </motion.button>
                </form>

                <p className="text-center text-xs text-gray-600 mt-6">
                  Remember your password?{' '}
                  <button onClick={() => setScreen("login")} className="text-violet-400 hover:text-violet-300 transition-colors font-medium">
                    Sign in
                  </button>
                </p>
              </motion.div>
            )}

            {/* ── RESET PASSWORD ── */}
            {screen === "reset" && (
              <motion.div key="reset" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <button onClick={() => setScreen("forgot")} className="flex items-center gap-1.5 text-gray-500 hover:text-gray-300 text-xs mb-8 transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div className="mb-8">
                  <h2 className="text-3xl font-extrabold text-white mb-1.5">Reset password</h2>
                  <p className="text-gray-500 text-sm">Enter the 6-digit code sent to <span className="text-violet-400">{resetEmail}</span></p>
                </div>

                <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Reset Code</label>
                    <input {...resetForm.register("otp")} placeholder="123456" maxLength={6}
                      className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 focus:bg-white/[0.06] transition-all tracking-widest text-center text-lg font-bold" />
                    {resetForm.formState.errors.otp && <p className="text-red-400 text-xs mt-1.5">{resetForm.formState.errors.otp.message}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">New Password</label>
                    <input {...resetForm.register("new_password")} type="password" placeholder="Min 8 characters"
                      className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 focus:bg-white/[0.06] transition-all" />
                    {resetForm.formState.errors.new_password && <p className="text-red-400 text-xs mt-1.5">{resetForm.formState.errors.new_password.message}</p>}
                  </div>

                  <motion.button type="submit" disabled={loading}
                    whileHover={{ scale: loading ? 1 : 1.02 }} whileTap={{ scale: loading ? 1 : 0.98 }}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition-all"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)' }}>
                    {loading ? "Resetting…" : <> Reset Password <ArrowRight className="w-4 h-4" /></>}
                  </motion.button>
                </form>
              </motion.div>
            )}

          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
