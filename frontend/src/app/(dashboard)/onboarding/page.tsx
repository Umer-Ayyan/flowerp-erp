"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/auth.store";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Zap, Check, ArrowRight, ArrowLeft, Building2, Upload,
  Users, Mail, Plus, X, Sparkles, Globe, Phone, MapPin,
  ChevronRight, Rocket,
} from "lucide-react";

// ── Steps ─────────────────────────────────────────────────────────────────────
const STEPS = [
  { id: 1, title: "Welcome", subtitle: "Let's get you set up" },
  { id: 2, title: "Company Profile", subtitle: "Basic info about your business" },
  { id: 3, title: "Invite Team", subtitle: "Add your colleagues" },
  { id: 4, title: "All Set!", subtitle: "You're ready to go" },
];

interface InviteRow { email: string; role: string }

export default function OnboardingPage() {
  const router = useRouter();
  const user = useAuthStore(s => s.user);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 2 state
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyCity, setCompanyCity] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  // Step 3 state
  const [invites, setInvites] = useState<InviteRow[]>([{ email: "", role: "staff" }]);
  const [inviteSending, setInviteSending] = useState(false);

  // Redirect if already onboarded
  useEffect(() => {
    const done = localStorage.getItem("onboarding_completed");
    if (done === "1") router.replace("/dashboard");
  }, [router]);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    const url = URL.createObjectURL(file);
    setLogoPreview(url);
  };

  const saveCompanyProfile = async () => {
    if (!companyPhone && !companyAddress) { setStep(3); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      if (companyPhone) fd.append("phone", companyPhone);
      if (companyWebsite) fd.append("website", companyWebsite);
      if (companyAddress) fd.append("address", companyAddress);
      if (companyCity) fd.append("city", companyCity);
      if (logoFile) fd.append("logo", logoFile);
      await api.patch("/organizations/profile", fd);
      toast.success("Company profile saved!");
    } catch {
      // Non-fatal — continue
    } finally {
      setLoading(false);
      setStep(3);
    }
  };

  const sendInvites = async () => {
    const validInvites = invites.filter(i => i.email.trim() && i.email.includes("@"));
    if (validInvites.length === 0) { setStep(4); return; }
    setInviteSending(true);
    try {
      await Promise.allSettled(
        validInvites.map(inv =>
          api.post("/auth/invite", { email: inv.email.trim(), role: inv.role })
        )
      );
      toast.success(`${validInvites.length} invite(s) sent!`);
    } catch {
      // Non-fatal
    } finally {
      setInviteSending(false);
      setStep(4);
    }
  };

  const finish = () => {
    localStorage.setItem("onboarding_completed", "1");
    router.push("/dashboard");
  };

  const addInviteRow = () => {
    if (invites.length < 5) setInvites(p => [...p, { email: "", role: "staff" }]);
  };

  const removeInviteRow = (i: number) =>
    setInvites(p => p.filter((_, idx) => idx !== i));

  const updateInvite = (i: number, field: keyof InviteRow, val: string) =>
    setInvites(p => p.map((row, idx) => idx === i ? { ...row, [field]: val } : row));

  return (
    <div className="min-h-screen bg-[#060612] flex items-center justify-center p-6">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-violet-600/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-2xl"
      >
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(135deg, #7c3aed, #f97316)" }}>
            <Zap className="h-5 w-5 text-white" />
          </div>
          <span className="text-white font-extrabold text-xl">
            Flow<span className="text-violet-400">ERP</span>
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                  s.id < step ? "bg-violet-600 text-white" :
                  s.id === step ? "bg-violet-600/20 border-2 border-violet-500 text-violet-400" :
                  "bg-white/5 border border-white/10 text-gray-600"
                }`}>
                  {s.id < step ? <Check className="w-4 h-4" /> : s.id}
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`h-px flex-1 w-16 mx-2 transition-all duration-500 ${
                    s.id < step ? "bg-violet-600" : "bg-white/10"
                  }`} />
                )}
              </div>
            ))}
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{STEPS[step - 1]?.title}</h2>
            <p className="text-gray-500 text-sm mt-0.5">{STEPS[step - 1]?.subtitle}</p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-8">
          <AnimatePresence mode="wait">

            {/* ── Step 1: Welcome ── */}
            {step === 1 && (
              <motion.div key="s1"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-6">
                <div className="text-center py-4">
                  <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-600/30 to-purple-600/20 border border-violet-500/20 flex items-center justify-center mx-auto mb-5">
                    <Sparkles className="w-10 h-10 text-violet-400" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-white mb-3">
                    Welcome, {user?.first_name}! 🎉
                  </h3>
                  <p className="text-gray-400 text-sm leading-relaxed max-w-md mx-auto">
                    Your FlowERP workspace is ready. Let's take 2 minutes to set it up so you can start managing your business right away.
                  </p>
                </div>

                {/* What's next cards */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { icon: Building2, title: "Company Profile", desc: "Logo, address, contact" },
                    { icon: Users, title: "Invite Team", desc: "Add colleagues" },
                    { icon: Rocket, title: "Start Working", desc: "All set!" },
                  ].map((c, i) => (
                    <div key={i} className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] text-center">
                      <div className="w-9 h-9 rounded-xl bg-violet-500/10 flex items-center justify-center mx-auto mb-2">
                        <c.icon className="w-4 h-4 text-violet-400" />
                      </div>
                      <p className="text-xs font-semibold text-white">{c.title}</p>
                      <p className="text-[11px] text-gray-600 mt-0.5">{c.desc}</p>
                    </div>
                  ))}
                </div>

                <button onClick={() => setStep(2)}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  Let's Get Started <ArrowRight className="w-4 h-4" />
                </button>

                <button onClick={finish} className="w-full text-center text-xs text-gray-600 hover:text-gray-400 transition-colors py-1">
                  Skip setup — go to dashboard
                </button>
              </motion.div>
            )}

            {/* ── Step 2: Company Profile ── */}
            {step === 2 && (
              <motion.div key="s2"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-5">

                {/* Logo Upload */}
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-white/10 flex items-center justify-center overflow-hidden bg-white/[0.03] shrink-0">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Building2 className="w-8 h-8 text-gray-600" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white mb-1">Company Logo</p>
                    <p className="text-xs text-gray-500 mb-2">PNG or JPG, recommended 200×200px</p>
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-medium text-gray-300 hover:bg-white/[0.08] transition-all">
                      <Upload className="w-3.5 h-3.5" /> Upload Logo
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                    </label>
                  </div>
                </div>

                {/* Fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Phone</label>
                    <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
                      <Phone className="w-4 h-4 text-gray-600 ml-3.5 shrink-0" />
                      <input value={companyPhone} onChange={e => setCompanyPhone(e.target.value)}
                        placeholder="+92 300 1234567"
                        className="flex-1 bg-transparent text-white placeholder-gray-600 px-3 py-3 text-sm focus:outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Website</label>
                    <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
                      <Globe className="w-4 h-4 text-gray-600 ml-3.5 shrink-0" />
                      <input value={companyWebsite} onChange={e => setCompanyWebsite(e.target.value)}
                        placeholder="https://yourcompany.com"
                        className="flex-1 bg-transparent text-white placeholder-gray-600 px-3 py-3 text-sm focus:outline-none" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Address</label>
                  <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
                    <MapPin className="w-4 h-4 text-gray-600 ml-3.5 shrink-0" />
                    <input value={companyAddress} onChange={e => setCompanyAddress(e.target.value)}
                      placeholder="Street address"
                      className="flex-1 bg-transparent text-white placeholder-gray-600 px-3 py-3 text-sm focus:outline-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">City</label>
                  <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
                    <MapPin className="w-4 h-4 text-gray-600 ml-3.5 shrink-0" />
                    <input value={companyCity} onChange={e => setCompanyCity(e.target.value)}
                      placeholder="Karachi"
                      className="flex-1 bg-transparent text-white placeholder-gray-600 px-3 py-3 text-sm focus:outline-none" />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setStep(1)}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm font-medium transition-all hover:bg-white/5">
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button onClick={saveCompanyProfile} disabled={loading}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white disabled:opacity-60"
                    style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                    {loading ? "Saving…" : <><Check className="w-4 h-4" /> Save & Continue</>}
                  </button>
                </div>
                <button onClick={() => setStep(3)} className="w-full text-center text-xs text-gray-600 hover:text-gray-400 transition-colors">
                  Skip for now
                </button>
              </motion.div>
            )}

            {/* ── Step 3: Invite Team ── */}
            {step === 3 && (
              <motion.div key="s3"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-5">

                <div className="text-center pb-2">
                  <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-3">
                    <Users className="w-7 h-7 text-blue-400" />
                  </div>
                  <p className="text-gray-400 text-sm">Invite team members by email. They'll receive a signup link.</p>
                </div>

                <div className="space-y-3">
                  {invites.map((inv, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="flex-1 flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl focus-within:border-violet-500/60 transition-all">
                        <Mail className="w-4 h-4 text-gray-600 ml-3.5 shrink-0" />
                        <input
                          value={inv.email}
                          onChange={e => updateInvite(i, "email", e.target.value)}
                          placeholder="colleague@company.com"
                          type="email"
                          className="flex-1 bg-transparent text-white placeholder-gray-600 px-3 py-3 text-sm focus:outline-none"
                        />
                      </div>
                      <select
                        value={inv.role}
                        onChange={e => updateInvite(i, "role", e.target.value)}
                        className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:border-violet-500/60 transition-all"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="staff">Staff</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      {invites.length > 1 && (
                        <button onClick={() => removeInviteRow(i)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {invites.length < 5 && (
                  <button onClick={addInviteRow}
                    className="flex items-center gap-2 text-sm text-violet-400 hover:text-violet-300 transition-colors">
                    <Plus className="w-4 h-4" /> Add another
                  </button>
                )}

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setStep(2)}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm font-medium transition-all hover:bg-white/5">
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button onClick={sendInvites} disabled={inviteSending}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white disabled:opacity-60"
                    style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                    {inviteSending ? "Sending…" : <><Mail className="w-4 h-4" /> Send Invites</>}
                  </button>
                </div>
                <button onClick={() => setStep(4)} className="w-full text-center text-xs text-gray-600 hover:text-gray-400 transition-colors">
                  Skip for now
                </button>
              </motion.div>
            )}

            {/* ── Step 4: Done ── */}
            {step === 4 && (
              <motion.div key="s4"
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="text-center space-y-6 py-4">

                <motion.div
                  initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
                  className="w-24 h-24 rounded-full bg-gradient-to-br from-green-500/30 to-emerald-500/20 border border-green-500/30 flex items-center justify-center mx-auto">
                  <Check className="w-12 h-12 text-green-400" />
                </motion.div>

                <div>
                  <h3 className="text-2xl font-extrabold text-white mb-2">You're all set! 🚀</h3>
                  <p className="text-gray-400 text-sm leading-relaxed max-w-sm mx-auto">
                    Your workspace is configured and ready. Start by creating your first sale, adding inventory, or exploring your industry modules.
                  </p>
                </div>

                {/* Quick Start Links */}
                <div className="grid grid-cols-2 gap-3 text-left">
                  {[
                    { href: "/sales/orders/new", label: "Create First Sale", color: "#10b981" },
                    { href: "/inventory/products", label: "Add Products", color: "#3b82f6" },
                    { href: "/crm/contacts", label: "Add Customers", color: "#f97316" },
                    { href: "/hr/employees", label: "Add Employees", color: "#a855f7" },
                  ].map(link => (
                    <a key={link.href} href={link.href}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.04] transition-all group">
                      <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">{link.label}</span>
                      <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 transition-colors" />
                    </a>
                  ))}
                </div>

                <button onClick={finish}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  <Rocket className="w-4 h-4" /> Go to Dashboard
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        {/* Step counter */}
        {step < 4 && (
          <p className="text-center text-xs text-gray-700 mt-4">
            Step {step} of {STEPS.length}
          </p>
        )}
      </motion.div>
    </div>
  );
}
