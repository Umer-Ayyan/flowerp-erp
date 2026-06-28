'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import {
  ClipboardCheck, ArrowRight, Building2, Mail, Phone,
  Globe, Layers, Users, Monitor, AlertCircle, FileText,
  Shield, Zap, BarChart3, ChevronLeft, Loader2,
} from 'lucide-react';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';

// ─── Static data ─────────────────────────────────────────────────────────────

const COUNTRIES = [
  'Pakistan', 'United Arab Emirates', 'Saudi Arabia', 'United Kingdom',
  'United States', 'Canada', 'Australia', 'India', 'Bangladesh',
  'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Other',
];

const INDUSTRIES = [
  'Trading & Distribution', 'Manufacturing', 'Textile & Garments',
  'Pharmaceutical', 'Freight & Logistics', 'Restaurant / F&B',
  'Steel & Metal', 'Real Estate', 'Rice / Commodity Trading',
  'Retail / Wholesale', 'Indenting', 'Chemical', 'Automotive',
  'Healthcare / Hospital', 'Education', 'Other',
];

const COMPANY_SIZES = [
  '1–10 employees', '11–50 employees', '51–200 employees',
  '201–500 employees', '500+ employees',
];

const BENEFITS = [
  { icon: BarChart3, text: 'Identify operational bottlenecks costing you money' },
  { icon: Zap,       text: 'Get a tailored ERP roadmap for your industry' },
  { icon: Shield,    text: 'Zero-commitment — completely free assessment' },
];

// ─── Types ───────────────────────────────────────────────────────────────────

type FormData = {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  industry: string;
  companySize: string;
  currentSoftware: string;
  biggestChallenge: string;
  notes: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

type ApiState = 'idle' | 'loading' | 'error';

const EMPTY: FormData = {
  fullName: '', company: '', email: '', phone: '',
  country: '', industry: '', companySize: '',
  currentSoftware: '', biggestChallenge: '', notes: '',
};

// ─── Validation ──────────────────────────────────────────────────────────────

function validate(data: FormData): FormErrors {
  const e: FormErrors = {};
  if (!data.fullName.trim())          e.fullName = 'Full name is required';
  if (!data.company.trim())           e.company = 'Company name is required';
  if (!data.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Valid email required';
  if (!data.phone.trim())             e.phone = 'Phone number is required';
  if (!data.country)                  e.country = 'Please select a country';
  if (!data.industry)                 e.industry = 'Please select your industry';
  if (!data.companySize)              e.companySize = 'Please select company size';
  if (!data.biggestChallenge.trim())  e.biggestChallenge = 'Please describe your biggest challenge';
  return e;
}

// ─── Field configs ────────────────────────────────────────────────────────────

const TEXT_FIELDS: {
  key: keyof FormData;
  label: string;
  placeholder: string;
  icon: React.ElementType;
  type?: string;
  required?: boolean;
  span?: boolean;
}[] = [
  { key: 'fullName',        label: 'Full Name',         placeholder: 'Ahmed Khan',                    icon: Users,    required: true },
  { key: 'company',         label: 'Company',           placeholder: 'Al-Fatah Industries Pvt. Ltd.', icon: Building2,required: true },
  { key: 'email',           label: 'Email Address',     placeholder: 'ahmed@company.com',             icon: Mail,     type: 'email', required: true },
  { key: 'phone',           label: 'Phone / WhatsApp',  placeholder: '+92 300 1234567',               icon: Phone,    type: 'tel', required: true },
  { key: 'currentSoftware', label: 'Current Software',  placeholder: 'Excel, QuickBooks, custom ERP…', icon: Monitor },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function BusinessAuditPage() {
  const router = useRouter();
  const [form, setForm]     = useState<FormData>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [api, setApi]       = useState<ApiState>('idle');
  const [apiMsg, setApiMsg] = useState('');

  function set(key: keyof FormData) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm(f => ({ ...f, [key]: e.target.value }));
      if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setApi('loading');
    setApiMsg('');

    try {
      const res = await fetch('/api/business-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));

      if (res.status === 429) {
        setApi('error');
        setApiMsg('Too many requests. Please wait a moment and try again.');
        return;
      }
      if (res.status === 422) {
        setApi('error');
        setApiMsg(json.message || 'Please review your details and try again.');
        return;
      }
      if (!res.ok) {
        setApi('error');
        setApiMsg(json.message || 'Something went wrong. Please try again.');
        return;
      }

      router.push('/audit/success');
    } catch {
      setApi('error');
      setApiMsg('Network error. Please check your connection and try again.');
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-950 via-violet-900 to-indigo-950 relative overflow-hidden">
      {/* Decorative blobs */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full bg-violet-600/20 blur-3xl" />
        <div className="absolute top-1/2 -right-40 w-[500px] h-[500px] rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-[400px] h-[400px] rounded-full bg-purple-700/10 blur-3xl" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 px-6 py-5 flex items-center justify-between max-w-6xl mx-auto">
        <Link href="/" className="flex items-center gap-2 text-white/80 hover:text-white transition-colors text-sm">
          <ChevronLeft className="w-4 h-4" />
          Back to FlowERP
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center shadow">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-semibold text-sm">FlowERP</span>
        </div>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-4 pb-24 pt-8 grid lg:grid-cols-[1fr_1.15fr] gap-12 items-start">

        {/* Left — Hero copy */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="lg:sticky lg:top-12 space-y-8"
        >
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-300 text-xs font-semibold uppercase tracking-wider">
            <ClipboardCheck className="w-3.5 h-3.5" />
            Limited slots — 100% Free
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl font-extrabold text-white leading-[1.1]">
              Get Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-rose-400">FREE</span>{' '}
              Business Operations Audit
            </h1>
            <p className="text-violet-200 text-lg leading-relaxed max-w-lg">
              Our ERP specialists will analyse your current workflow, identify hidden
              inefficiencies, and deliver a tailored digital transformation roadmap —
              at no cost, no strings attached.
            </p>
          </div>

          {/* Benefits */}
          <ul className="space-y-4">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-700/50 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-violet-300" />
                </div>
                <span className="text-violet-100 text-sm leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>

          {/* Social proof */}
          <div className="pt-4 border-t border-violet-700/50 space-y-3">
            <p className="text-violet-400 text-xs font-semibold uppercase tracking-wider">Trusted by businesses in</p>
            <div className="flex flex-wrap gap-2">
              {['Karachi', 'Lahore', 'Dubai', 'London', 'Toronto'].map(city => (
                <span key={city} className="px-3 py-1 rounded-full bg-violet-800/60 text-violet-200 text-xs border border-violet-600/40">
                  {city}
                </span>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right — Form card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut', delay: 0.1 }}
        >
          <div className="bg-white rounded-3xl shadow-2xl shadow-black/40 overflow-hidden">
            {/* Card header */}
            <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-8 py-6">
              <h2 className="text-white font-bold text-xl">Request Your Free Audit</h2>
              <p className="text-violet-200 text-sm mt-1">Takes less than 2 minutes. Our team responds within 24 hours.</p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="px-8 py-8 space-y-5">

              {/* Error banner */}
              <AnimatePresence>
                {api === 'error' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-start gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{apiMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 2-col grid for main fields */}
              <div className="grid sm:grid-cols-2 gap-4">
                {TEXT_FIELDS.map(({ key, label, placeholder, icon: Icon, type, required }) => (
                  <FormField key={key} label={label} required={required} error={errors[key]}>
                    <div className="relative">
                      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <Input
                        type={type || 'text'}
                        placeholder={placeholder}
                        value={form[key]}
                        onChange={set(key)}
                        error={!!errors[key]}
                        className="pl-9"
                      />
                    </div>
                  </FormField>
                ))}

                {/* Country */}
                <FormField label="Country" required error={errors.country}>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
                    <Select
                      value={form.country}
                      onChange={set('country')}
                      error={!!errors.country}
                      placeholder="Select country"
                      className="pl-9"
                    >
                      {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </div>
                </FormField>

                {/* Industry */}
                <FormField label="Industry" required error={errors.industry}>
                  <div className="relative">
                    <Layers className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
                    <Select
                      value={form.industry}
                      onChange={set('industry')}
                      error={!!errors.industry}
                      placeholder="Select industry"
                      className="pl-9"
                    >
                      {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                    </Select>
                  </div>
                </FormField>

                {/* Company size — full width */}
                <div className="sm:col-span-2">
                  <FormField label="Company Size" required error={errors.companySize}>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {COMPANY_SIZES.map(size => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => { setForm(f => ({ ...f, companySize: size })); setErrors(p => ({ ...p, companySize: undefined })); }}
                          className={`px-2 py-2 rounded-xl text-xs font-medium border transition-all text-center leading-tight ${
                            form.companySize === size
                              ? 'bg-violet-600 border-violet-600 text-white shadow-sm shadow-violet-200'
                              : 'bg-white border-gray-200 text-gray-600 hover:border-violet-400 hover:text-violet-700'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                    {errors.companySize && (
                      <p className="text-xs text-red-500 mt-1 flex items-center gap-1">⚠ {errors.companySize}</p>
                    )}
                  </FormField>
                </div>
              </div>

              {/* Biggest challenge — full width */}
              <FormField label="Biggest Operational Challenge" required error={errors.biggestChallenge}
                hint="E.g. inventory discrepancies, manual invoicing, multi-branch reporting…">
                <div className="relative">
                  <AlertCircle className="absolute left-3 top-3 w-4 h-4 text-gray-400 pointer-events-none" />
                  <Textarea
                    placeholder="Describe the pain point costing you the most time or money…"
                    value={form.biggestChallenge}
                    onChange={set('biggestChallenge')}
                    error={!!errors.biggestChallenge}
                    rows={3}
                    className="pl-9"
                  />
                </div>
              </FormField>

              {/* Notes */}
              <FormField label="Additional Notes" hint="Anything else you'd like our team to know (optional)">
                <div className="relative">
                  <FileText className="absolute left-3 top-3 w-4 h-4 text-gray-400 pointer-events-none" />
                  <Textarea
                    placeholder="Any specific modules, integrations, or requirements…"
                    value={form.notes}
                    onChange={set('notes')}
                    rows={2}
                    className="pl-9"
                  />
                </div>
              </FormField>

              {/* Submit */}
              <Button
                type="submit"
                loading={api === 'loading'}
                size="lg"
                className="w-full !bg-gradient-to-r !from-orange-500 !to-rose-500 hover:!from-orange-600 hover:!to-rose-600 !border-transparent !shadow-orange-200 !text-white !font-semibold"
                icon={api === 'loading' ? undefined : <ArrowRight className="w-4 h-4" />}
              >
                {api === 'loading' ? 'Submitting your request…' : 'Get My Free Audit'}
              </Button>

              <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Your information is encrypted and never shared.
              </p>
            </form>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
