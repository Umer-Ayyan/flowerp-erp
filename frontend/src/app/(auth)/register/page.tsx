"use client";

import { useState, useRef } from "react";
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
  Building2, User, Mail, Lock, Globe, Check, Sparkles,
  Ship, ShoppingCart, Factory, Store, UtensilsCrossed, Briefcase,
  CreditCard, MailCheck, RefreshCw, Shirt, Pill, FileText,
  Stethoscope, GraduationCap, Monitor, Layers, Wheat,
  Car, Home, FlaskConical, PaintBucket, Tag,
} from "lucide-react";
import { INDUSTRY_DESCRIPTIONS, type Industry } from "@/lib/modules";

const schema = z.object({
  company_name: z.string().min(2, "Company name required"),
  slug: z.string()
    .min(3, "Min 3 characters")
    .max(50, "Max 50 characters")
    .regex(/^[a-z0-9][a-z0-9\-]+[a-z0-9]$/, "Lowercase letters, numbers and hyphens only"),
  industry: z.string().default("general"),
  country: z.string().default("Pakistan"),
  currency: z.string().default("PKR"),
  first_name: z.string().min(1, "Required"),
  last_name: z.string().min(1, "Required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Min 8 characters"),
  confirm_password: z.string(),
  nic: z.string()
    .regex(/^\d{5}-?\d{7}-?\d{1}$|^\d{13}$/, "Valid CNIC required (e.g. 42101-1234567-8)")
    .optional().or(z.literal("")),
}).refine(d => d.password === d.confirm_password, {
  message: "Passwords don't match",
  path: ["confirm_password"],
});

type FormData = z.infer<typeof schema>;

const TRIAL_PERKS = [
  "Industry-specific modules",
  "Up to 5 users",
  "2 Warehouses",
  "No credit card required",
  "Full support included",
  "Cancel anytime",
];

const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR", "INR", "BDT", "NGN", "KES"];

interface IndustryOption {
  key: Industry;
  label: string;
  icon: React.ElementType;
  color: string;
}

const INDUSTRY_OPTIONS: IndustryOption[] = [
  { key: "restaurant",         label: "Restaurant / F&B",       icon: UtensilsCrossed, color: "#ef4444" },
  { key: "retail",             label: "Retail / POS",           icon: Store,           color: "#a855f7" },
  { key: "freight_forwarding", label: "Freight Forwarding",     icon: Ship,            color: "#3b82f6" },
  { key: "manufacturing",      label: "Manufacturing",          icon: Factory,         color: "#10b981" },
  { key: "ecommerce",          label: "E-commerce",             icon: ShoppingCart,    color: "#f97316" },
  { key: "textile",            label: "Textile",                icon: Shirt,           color: "#06b6d4" },
  { key: "pharmaceutical",     label: "Pharmaceutical",         icon: Pill,            color: "#22c55e" },
  { key: "indenting",          label: "Indenting / Commission", icon: FileText,        color: "#8b5cf6" },
  { key: "hospital",           label: "Hospital / Clinic",      icon: Stethoscope,     color: "#f43f5e" },
  { key: "school",             label: "School / Academy",       icon: GraduationCap,   color: "#eab308" },
  { key: "steel",              label: "Steel / Metal",          icon: Layers,          color: "#64748b" },
  { key: "rice",               label: "Rice Mill / Flour Mill", icon: Wheat,           color: "#d97706" },
  { key: "automotive",         label: "Automotive / Workshop",  icon: Car,             color: "#dc2626" },
  { key: "real_estate",        label: "Real Estate",            icon: Home,            color: "#0ea5e9" },
  { key: "chemical",           label: "Chemical / Paint",       icon: FlaskConical,    color: "#7c3aed" },
  { key: "trading",            label: "Trading / Import-Export",icon: Tag,             color: "#f59e0b" },
  { key: "general",            label: "General / Other",        icon: Briefcase,       color: "#6b7280" },
];

// ── OTP Input Component ───────────────────────────────────────────────────────
function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, "").split("").slice(0, 6);

  const handleKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus();
    }
  };

  const handleChange = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = d;
    onChange(next.join("").slice(0, 6));
    if (d && i < 5) inputs.current[i + 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) { onChange(pasted); inputs.current[Math.min(pasted.length, 5)]?.focus(); }
    e.preventDefault();
  };

  return (
    <div className="flex gap-3 justify-center" onPaste={handlePaste}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input key={i}
          ref={el => { inputs.current[i] = el; }}
          type="text" inputMode="numeric" maxLength={1}
          value={digits[i] || ""}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKey(i, e)}
          className={`w-12 h-14 text-center text-xl font-bold rounded-xl border transition-all focus:outline-none ${
            digits[i]
              ? "bg-violet-500/20 border-violet-500 text-white"
              : "bg-white/[0.04] border-white/10 text-white focus:border-violet-500/60"
          }`}
        />
      ))}
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [step, setStep]               = useState(1);
  const [loading, setLoading]         = useState(false);
  const [showPass, setShowPass]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [otpValue, setOtpValue]       = useState("");
  const [otpLoading, setOtpLoading]   = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [registeredName, setRegisteredName]   = useState("");
  const [pendingAuth, setPendingAuth] = useState<any>(null);

  const { register, handleSubmit, watch, setValue, trigger, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { industry: "general", country: "Pakistan", currency: "PKR" },
  });

  const selectedIndustry = watch("industry") as Industry;

  const autoSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

  const goToStep2 = async () => {
    const ok = await trigger(["company_name", "slug", "industry", "country", "currency"]);
    if (ok) setStep(2);
  };

  const baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const payload = { ...data };
      if (!payload.nic) delete payload.nic;
      const res = await axios.post(`${baseURL}/auth/register`, payload);
      const authData = res.data;

      setRegisteredEmail(data.email);
      setRegisteredName(data.first_name);
      setPendingAuth(authData);

      if (authData.requires_email_verification) {
        toast.success("Account created! Check your email for the verification code.");
        setStep(3);
      } else {
        // No OTP required — go straight to dashboard
        _finalizeAuth(authData);
      }
    } catch (e: any) {
      const msg = e?.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const _finalizeAuth = (authData: any) => {
    const { access_token, refresh_token, user, org_slug, trial_days, enabled_modules, industry } = authData;
    Cookies.set("access_token", access_token, { expires: 1, sameSite: "lax" });
    if (refresh_token) Cookies.set("refresh_token", refresh_token, { expires: 30, sameSite: "lax" });
    Cookies.set("org_slug", org_slug, { expires: 30, sameSite: "lax" });
    setAuth({ ...user, enabled_modules: enabled_modules ?? [], industry: industry ?? "general" }, access_token, org_slug);
    toast.success(`Welcome! Your ${trial_days}-day trial has started. 🎉`);
    router.push("/onboarding");
  };

  const handleVerifyOtp = async () => {
    if (otpValue.length < 6) { toast.error("Enter the 6-digit code"); return; }
    setOtpLoading(true);
    try {
      await axios.post(`${baseURL}/auth/verify-email`, { email: registeredEmail, otp: otpValue });
      toast.success("Email verified!");
      if (pendingAuth) _finalizeAuth(pendingAuth);
    } catch (e: any) {
      const msg = e?.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Invalid code. Please try again.");
      setOtpValue("");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setResendLoading(true);
    try {
      await axios.post(`${baseURL}/auth/resend-otp`, { email: registeredEmail, first_name: registeredName });
      toast.success("New code sent to your email!");
    } catch (e: any) {
      const msg = e?.response?.data?.detail;
      toast.error(typeof msg === "string" ? msg : "Could not resend. Try again later.");
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#060612]">

      {/* ── Left Panel ── */}
      <div className="hidden lg:flex lg:w-[44%] relative flex-col justify-between p-14 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.04)_1px,transparent_1px)] bg-[size:52px_52px]" />
        <motion.div className="absolute w-[450px] h-[450px] rounded-full blur-3xl opacity-10 bg-violet-600 -top-20 -left-20 pointer-events-none"
          animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity }} />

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

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="relative">
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-bold px-3 py-1.5 rounded-full mb-6">
            <Sparkles className="w-3 h-3" /> 14-Day Free Trial
          </div>
          <h1 className="text-4xl font-extrabold text-white leading-tight mb-4">
            Built for<br />
            <span className="bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent">
              your industry.
            </span>
          </h1>
          <p className="text-gray-500 text-sm leading-relaxed mb-8">
            FlowERP adapts to your business — freight forwarding, e-commerce, manufacturing and more.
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

        <p className="relative text-gray-700 text-xs">© 2026 Suvora Tech · All rights reserved</p>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative overflow-y-auto">
        <div className="absolute inset-0 bg-[#09091f]" />

        <motion.div className="relative w-full max-w-lg my-auto"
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
          {step < 3 && (
            <div className="flex items-center gap-3 mb-8">
              {[
                { n: 1, label: "Company & Industry" },
                { n: 2, label: "Your Account" },
              ].map(({ n, label }) => (
                <div key={n} className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    n < step ? "bg-violet-600 text-white" :
                    n === step ? "bg-violet-600/20 text-violet-400 ring-2 ring-violet-500/50" :
                    "bg-white/5 text-gray-600"
                  }`}>
                    {n < step ? <Check className="w-3.5 h-3.5" /> : n}
                  </div>
                  <span className={`text-xs font-medium ${n === step ? "text-violet-400" : "text-gray-600"}`}>{label}</span>
                  {n < 2 && <div className="w-8 h-px bg-white/10 mx-1" />}
                </div>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">

            {/* ── STEP 3: OTP Verification ── */}
            {step === 3 && (
              <motion.div key="step3"
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                className="text-center space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mx-auto">
                  <MailCheck className="w-8 h-8 text-violet-400" />
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-white mb-2">Check your email</h2>
                  <p className="text-gray-500 text-sm">
                    We sent a 6-digit verification code to<br />
                    <span className="text-violet-400 font-semibold">{registeredEmail}</span>
                  </p>
                </div>

                <OtpInput value={otpValue} onChange={setOtpValue} />

                <motion.button
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  onClick={handleVerifyOtp}
                  disabled={otpLoading || otpValue.length < 6}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  {otpLoading ? (
                    <><svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg> Verifying…</>
                  ) : (
                    <><Check className="w-4 h-4" /> Verify & Continue</>
                  )}
                </motion.button>

                <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                  Didn't receive it?
                  <button onClick={handleResendOtp} disabled={resendLoading}
                    className="text-violet-400 hover:text-violet-300 font-medium flex items-center gap-1 disabled:opacity-50 transition-colors">
                    {resendLoading ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Sending…</> : "Resend code"}
                  </button>
                </div>

                <p className="text-xs text-gray-700">Code expires in 10 minutes</p>
              </motion.div>
            )}

            {/* ── STEP 1 ── */}
            {step === 1 && (
              <motion.div key="step1"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold text-white mb-1">Set up your company</h2>
                  <p className="text-gray-500 text-sm">Choose your industry — we&apos;ll configure the right modules</p>
                </div>

                <Field label="Company Name" error={errors.company_name?.message}>
                  <InputIcon icon={<Building2 className="w-4 h-4 text-gray-600" />}>
                    <input {...register("company_name", {
                      onChange: e => setValue("slug", autoSlug(e.target.value))
                    })}
                      placeholder="Acme Logistics"
                      className={INPUT_CLS} />
                  </InputIcon>
                </Field>

                <Field label="Organization Slug" error={errors.slug?.message}
                  hint="Used to identify your workspace — e.g. acme-logistics">
                  <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl overflow-hidden focus-within:border-violet-500/60">
                    <span className="pl-4 text-gray-600 text-sm select-none shrink-0">flowerp /</span>
                    <input {...register("slug")}
                      placeholder="acme-logistics"
                      className="flex-1 bg-transparent text-white placeholder-gray-600 px-2 py-3 text-sm focus:outline-none" />
                  </div>
                </Field>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">
                    Select Your Industry
                  </label>
                  <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                    {INDUSTRY_OPTIONS.map(({ key, label, icon: Icon, color }) => {
                      const isSelected = selectedIndustry === key;
                      return (
                        <motion.button key={key} type="button"
                          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                          onClick={() => setValue("industry", key)}
                          className="relative text-left p-3.5 rounded-xl border transition-all duration-200"
                          style={{
                            background: isSelected ? `${color}14` : "rgba(255,255,255,0.03)",
                            borderColor: isSelected ? `${color}60` : "rgba(255,255,255,0.07)",
                          }}>
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                              style={{ background: `${color}20` }}>
                              <Icon className="w-4 h-4" style={{ color }} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white leading-tight">{label}</p>
                              <p className="text-[10px] text-gray-500 mt-0.5 leading-tight line-clamp-2">
                                {INDUSTRY_DESCRIPTIONS[key]}
                              </p>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center"
                              style={{ background: color }}>
                              <Check className="w-2.5 h-2.5 text-white" />
                            </div>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                  <input type="hidden" {...register("industry")} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Field label="Country" error={errors.country?.message}>
                    <InputIcon icon={<Globe className="w-4 h-4 text-gray-600" />}>
                      <input {...register("country")} placeholder="Pakistan" className={INPUT_CLS} />
                    </InputIcon>
                  </Field>
                  <Field label="Currency" error={errors.currency?.message}>
                    <select {...register("currency")} className={SELECT_CLS}>
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </Field>
                </div>

                <motion.button type="button" onClick={goToStep2}
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white mt-2"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  Continue <ArrowRight className="w-4 h-4" />
                </motion.button>
              </motion.div>
            )}

            {/* ── STEP 2 ── */}
            {step === 2 && (
              <motion.div key="step2"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold text-white mb-1">Create your account</h2>
                  <p className="text-gray-500 text-sm">You&apos;ll be the admin of your workspace</p>
                </div>

                {(() => {
                  const ind = INDUSTRY_OPTIONS.find(i => i.key === selectedIndustry);
                  if (!ind) return null;
                  const Icon = ind.icon;
                  return (
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border"
                      style={{ background: `${ind.color}10`, borderColor: `${ind.color}30` }}>
                      <Icon className="w-4 h-4 shrink-0" style={{ color: ind.color }} />
                      <div>
                        <p className="text-xs font-semibold text-white">{ind.label}</p>
                        <p className="text-[10px] text-gray-500">Industry-specific modules will be enabled</p>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-4">
                  <Field label="First Name" error={errors.first_name?.message}>
                    <InputIcon icon={<User className="w-4 h-4 text-gray-600" />}>
                      <input {...register("first_name")} placeholder="Muhammad" className={INPUT_CLS} />
                    </InputIcon>
                  </Field>
                  <Field label="Last Name" error={errors.last_name?.message}>
                    <input {...register("last_name")} placeholder="Ali"
                      className="w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all" />
                  </Field>
                </div>

                <Field label="Email Address" error={errors.email?.message}>
                  <InputIcon icon={<Mail className="w-4 h-4 text-gray-600" />}>
                    <input {...register("email")} type="email" placeholder="name@company.com" className={INPUT_CLS} />
                  </InputIcon>
                </Field>

                {/* NIC Field */}
                <Field label="CNIC (Optional)" error={errors.nic?.message}
                  hint="Aik NIC se sirf aik free trial — 42101-1234567-8">
                  <InputIcon icon={<CreditCard className="w-4 h-4 text-gray-600" />}>
                    <input {...register("nic")} placeholder="42101-1234567-8" className={INPUT_CLS} maxLength={15} />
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
                  <motion.button onClick={handleSubmit(onSubmit)} disabled={loading}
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
