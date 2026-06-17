"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import Cookies from "js-cookie";
import { useAuthStore } from "@/store/auth.store";
import toast from "react-hot-toast";
import {
  Zap, ArrowRight, ArrowLeft, Eye, EyeOff,
  Building2, User, Mail, Lock, Globe, Check, Sparkles
} from "lucide-react";

const schema = z.object({
  company_name: z.string().min(2, "Company name required"),
  slug: z.string()
    .min(3, "Min 3 characters")
    .max(50, "Max 50 characters")
    .regex(/^[a-z0-9][a-z0-9\-]+[a-z0-9]$/, "Lowercase letters, numbers and hyphens only"),
  industry: z.string().default("General"),
  country: z.string().default("United States"),
  currency: z.string().default("USD"),
  first_name: z.string().min(1, "Required"),
  last_name: z.string().min(1, "Required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Min 8 characters"),
  confirm_password: z.string(),
}).refine(d => d.password === d.confirm_password, {
  message: "Passwords don't match",
  path: ["confirm_password"],
});

type FormData = z.infer<typeof schema>;

const TRIAL_PERKS = [
  "All modules unlocked",
  "Up to 5 users",
  "2 Warehouses",
  "No credit card required",
  "Full support included",
  "Cancel anytime",
];

const CURRENCIES = ["USD","EUR","GBP","AED","SAR","PKR","INR","BDT","NGN","KES"];
const INDUSTRIES = ["General","Retail & Distribution","Manufacturing","Wholesale","E-Commerce","Food & Beverage","Healthcare","Construction","Education","Other"];

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [step, setStep] = useState(1); // 1 = company, 2 = account
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { register, handleSubmit, watch, setValue, trigger, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { industry: "General", country: "United States", currency: "USD" },
  });

  // Auto-generate slug from company name
  const companyName = watch("company_name");
  const autoSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

  const goToStep2 = async () => {
    const ok = await trigger(["company_name", "slug", "industry", "country", "currency"]);
    if (ok) setStep(2);
  };

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
      const res = await axios.post(`${baseURL}/auth/register`, data);
      const { access_token, refresh_token, user, org_slug, trial_days } = res.data;

      Cookies.set("access_token", access_token, { expires: 1, sameSite: "lax" });
      if (refresh_token) Cookies.set("refresh_token", refresh_token, { expires: 30, sameSite: "lax" });
      Cookies.set("org_slug", org_slug, { expires: 30, sameSite: "lax" });

      setAuth(user, access_token, org_slug);
      toast.success(`Welcome! Your ${trial_days}-day trial has started.`);
      router.push("/dashboard");
    } catch (e: any) {
      const msg = e?.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#060612]">

      {/* ── Left Panel ── */}
      <div className="hidden lg:flex lg:w-[44%] relative flex-col justify-between p-14 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.04)_1px,transparent_1px)] bg-[size:52px_52px]" />
        <motion.div className="absolute w-[450px] h-[450px] rounded-full blur-3xl opacity-10 bg-violet-600 -top-20 -left-20 pointer-events-none"
          animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity }} />

        {/* Logo */}
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-white font-extrabold text-xl">Flow<span className="text-violet-400">ERP</span></span>
            <p className="text-[10px] text-gray-600 uppercase tracking-widest font-semibold">Enterprise Suite</p>
          </div>
        </motion.div>

        {/* Trial card */}
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="relative">
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-bold px-3 py-1.5 rounded-full mb-6">
            <Sparkles className="w-3 h-3" /> 14-Day Free Trial
          </div>
          <h1 className="text-4xl font-extrabold text-white leading-tight mb-4">
            Start building<br />
            <span className="bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent">
              your workspace
            </span><br />
            today.
          </h1>
          <p className="text-gray-500 text-sm leading-relaxed mb-8">
            Get full access to every module for 14 days. No credit card, no commitment.
          </p>

          <div className="space-y-3">
            {TRIAL_PERKS.map((perk, i) => (
              <motion.div key={perk} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.06 }}
                className="flex items-center gap-3 text-sm text-gray-400">
                <div className="w-5 h-5 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 text-violet-400" />
                </div>
                {perk}
              </motion.div>
            ))}
          </div>
        </motion.div>

        <p className="relative text-gray-700 text-xs">© 2025 Suvora Tech · All rights reserved</p>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative">
        <div className="absolute inset-0 bg-[#09091f]" />

        <motion.div className="relative w-full max-w-lg"
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>

          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="font-extrabold text-white text-lg">Flow<span className="text-violet-400">ERP</span></span>
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-3 mb-8">
            {[1, 2].map(s => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  s < step ? "bg-violet-600 text-white" :
                  s === step ? "bg-violet-600/20 text-violet-400 ring-2 ring-violet-500/50" :
                  "bg-white/5 text-gray-600"
                }`}>
                  {s < step ? <Check className="w-3.5 h-3.5" /> : s}
                </div>
                <span className={`text-xs font-medium ${s === step ? "text-violet-400" : "text-gray-600"}`}>
                  {s === 1 ? "Company" : "Your Account"}
                </span>
                {s < 2 && <div className="w-8 h-px bg-white/10 mx-1" />}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            <AnimatePresence mode="wait">
              {step === 1 ? (
                <motion.div key="step1"
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-extrabold text-white mb-1">Set up your company</h2>
                    <p className="text-gray-500 text-sm">Tell us about your organization</p>
                  </div>

                  {/* Company name */}
                  <Field label="Company Name" error={errors.company_name?.message}>
                    <InputIcon icon={<Building2 className="w-4 h-4 text-gray-600" />}>
                      <input {...register("company_name", {
                        onChange: e => setValue("slug", autoSlug(e.target.value))
                      })}
                        placeholder="Acme Corp"
                        className={INPUT_CLS} />
                    </InputIcon>
                  </Field>

                  {/* Slug */}
                  <Field label="Organization Slug" error={errors.slug?.message}
                    hint="Used to log in — e.g. flowerp.suvora.tech/login → slug: acme-corp">
                    <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl overflow-hidden focus-within:border-violet-500/60">
                      <span className="pl-4 text-gray-600 text-sm select-none shrink-0">flowerp /</span>
                      <input {...register("slug")}
                        placeholder="acme-corp"
                        className="flex-1 bg-transparent text-white placeholder-gray-600 px-2 py-3 text-sm focus:outline-none" />
                    </div>
                  </Field>

                  {/* Industry + Currency */}
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Industry" error={errors.industry?.message}>
                      <select {...register("industry")} className={SELECT_CLS}>
                        {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                      </select>
                    </Field>
                    <Field label="Currency" error={errors.currency?.message}>
                      <select {...register("currency")} className={SELECT_CLS}>
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </Field>
                  </div>

                  {/* Country */}
                  <Field label="Country" error={errors.country?.message}>
                    <InputIcon icon={<Globe className="w-4 h-4 text-gray-600" />}>
                      <input {...register("country")} placeholder="United States" className={INPUT_CLS} />
                    </InputIcon>
                  </Field>

                  <motion.button type="button" onClick={goToStep2}
                    whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white mt-2"
                    style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                    Continue <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div key="step2"
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-extrabold text-white mb-1">Create your account</h2>
                    <p className="text-gray-500 text-sm">You&apos;ll be the admin of your workspace</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <Field label="First Name" error={errors.first_name?.message}>
                      <InputIcon icon={<User className="w-4 h-4 text-gray-600" />}>
                        <input {...register("first_name")} placeholder="John" className={INPUT_CLS} />
                      </InputIcon>
                    </Field>
                    <Field label="Last Name" error={errors.last_name?.message}>
                      <input {...register("last_name")} placeholder="Smith"
                        className={`w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all`} />
                    </Field>
                  </div>

                  <Field label="Email Address" error={errors.email?.message}>
                    <InputIcon icon={<Mail className="w-4 h-4 text-gray-600" />}>
                      <input {...register("email")} type="email" placeholder="john@company.com" className={INPUT_CLS} />
                    </InputIcon>
                  </Field>

                  <Field label="Password" error={errors.password?.message}>
                    <div className="relative">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2"><Lock className="w-4 h-4 text-gray-600" /></div>
                      <input {...register("password")} type={showPass ? "text" : "password"} placeholder="Min 8 characters"
                        className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl pl-10 pr-11 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all" />
                      <button type="button" onClick={() => setShowPass(p => !p)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400">
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Field>

                  <Field label="Confirm Password" error={errors.confirm_password?.message}>
                    <div className="relative">
                      <input {...register("confirm_password")} type={showConfirm ? "text" : "password"} placeholder="Repeat password"
                        className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 pr-11 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all" />
                      <button type="button" onClick={() => setShowConfirm(p => !p)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400">
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Field>

                  <div className="flex gap-3 mt-2">
                    <button type="button" onClick={() => setStep(1)}
                      className="flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm font-medium transition-all hover:bg-white/5">
                      <ArrowLeft className="w-4 h-4" /> Back
                    </button>
                    <motion.button type="submit" disabled={loading}
                      whileHover={{ scale: loading ? 1 : 1.02 }} whileTap={{ scale: loading ? 1 : 0.98 }}
                      className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-60"
                      style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                      {loading ? (
                        <><svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                        </svg> Creating workspace…</>
                      ) : (
                        <><Sparkles className="w-4 h-4" /> Start Free Trial</>
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>

          <p className="text-center text-xs text-gray-700 mt-6">
            Already have an account?{" "}
            <Link href="/login" className="text-violet-400 hover:text-violet-300 font-medium transition-colors">
              Sign in
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────
const INPUT_CLS = "flex-1 bg-transparent text-white placeholder-gray-600 py-3 pr-4 text-sm focus:outline-none";
const SELECT_CLS = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all";

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">{label}</label>
      {children}
      {hint && !error && <p className="text-[11px] text-gray-600 mt-1.5">{hint}</p>}
      {error && <p className="text-red-400 text-xs mt-1.5">{error}</p>}
    </div>
  );
}

function InputIcon({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
      <div className="pl-3.5 shrink-0">{icon}</div>
      {children}
    </div>
  );
}
