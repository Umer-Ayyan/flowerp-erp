'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TextPlugin } from 'gsap/TextPlugin';
import Link from 'next/link';
import {
  ArrowRight, BarChart3, Box, Users, ShoppingCart, Truck,
  FileText, Layers, Zap, Shield, Globe, ChevronDown,
  Check, Star, Menu, X, Play, TrendingUp, Package, CreditCard,
  ClipboardCheck,
  UtensilsCrossed, HeartPulse, Ship, Monitor, GraduationCap,
  Shirt, Pill, Factory, Boxes, Building2, Wheat, Store,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger, TextPlugin);

// ─── Data ───────────────────────────────────────────────────────────────────

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how' },
  { label: 'Modules', href: '#modules' },
  { label: 'Pricing', href: '#pricing' },
];

const STATS = [
  { value: '18', label: 'Industries', icon: Layers },
  { value: '99.9%', label: 'Uptime', icon: Zap },
  { value: 'Real-time', label: 'Analytics', icon: BarChart3 },
  { value: 'Multi', label: 'Tenant', icon: Globe },
];

const INDUSTRY_LOGOS = [
  "Textile & Garments", "Pharmaceutical", "Freight Forwarding",
  "Manufacturing", "Restaurant / F&B", "Steel & Metal",
  "Trading", "Real Estate", "Rice / Commodity", "Paint & Coatings",
  "Indenting", "Retail / Wholesale",
];

const TESTIMONIALS = [
  {
    quote: "FlowERP replaced 3 separate systems. Our indenting team now tracks every commission in real-time.",
    name: "Tariq Mehmood", title: "MD, Crescent Trading Co.", industry: "Indenting",
  },
  {
    quote: "The freight module handles our entire job order cycle — from quotation to invoice in one place.",
    name: "Sana Ali", title: "Operations Head, Swift Logistics", industry: "Freight",
  },
  {
    quote: "Restaurant POS + kitchen display + supplier orders — everything synced. Game changer.",
    name: "Ahmed Raza", title: "Owner, Dine Fine Restaurants", industry: "Restaurant",
  },
];

const FEATURES = [
  {
    icon: ShoppingCart,
    color: 'from-violet-500 to-purple-600',
    title: 'Sales Management',
    desc: 'Enterprise order flow: Draft → Confirm → Approve → Dispatch → Invoice. Complete audit trail.',
  },
  {
    icon: Box,
    color: 'from-blue-500 to-cyan-600',
    title: 'Inventory Control',
    desc: 'Real-time stock levels, reservations, transfers, adjustments across multiple warehouses.',
  },
  {
    icon: Truck,
    color: 'from-emerald-500 to-teal-600',
    title: 'Distribution & Routes',
    desc: 'Route planning, delivery management, and field sales tracking for distribution operations.',
  },
  {
    icon: FileText,
    color: 'from-orange-500 to-amber-600',
    title: 'Finance & Accounting',
    desc: 'Double-entry GL, automated invoice posting, payment tracking, and financial reports.',
  },
  {
    icon: Users,
    color: 'from-pink-500 to-rose-600',
    title: 'HR & Payroll',
    desc: 'Employee management, attendance, leave approvals, and automated payroll processing.',
  },
  {
    icon: BarChart3,
    color: 'from-indigo-500 to-violet-600',
    title: 'Reports & Analytics',
    desc: 'Live dashboards, KPI tracking, and exportable reports for data-driven decisions.',
  },
];

const MODULES = [
  { icon: ShoppingCart, name: 'Sales', color: '#7c3aed' },
  { icon: Package, name: 'Inventory', color: '#2563eb' },
  { icon: Truck, name: 'Distribution', color: '#059669' },
  { icon: FileText, name: 'Purchasing', color: '#d97706' },
  { icon: CreditCard, name: 'Finance', color: '#db2777' },
  { icon: Users, name: 'HR', color: '#7c3aed' },
  { icon: BarChart3, name: 'Reports', color: '#0891b2' },
  { icon: Shield, name: 'Roles & Access', color: '#dc2626' },
];

// ─── Products mega-menu: core modules + top industries ───────────────────────

const MENU_MODULES = [
  { icon: ShoppingCart, name: 'Sales & Orders', desc: 'Quote to invoice, approvals', color: '#7c3aed', href: '/modules/sales' },
  { icon: Package, name: 'Inventory', desc: 'Multi-warehouse stock control', color: '#2563eb', href: '/modules/inventory' },
  { icon: Truck, name: 'Distribution', desc: 'Routes, delivery, field sales', color: '#059669', href: '/modules/distribution' },
  { icon: CreditCard, name: 'Finance', desc: 'Double-entry GL & payments', color: '#db2777', href: '/modules/finance' },
  { icon: Users, name: 'HR & Payroll', desc: 'Attendance, leave, payroll', color: '#f97316', href: '/modules/hr' },
  { icon: BarChart3, name: 'Reports & BI', desc: 'Live dashboards & KPIs', color: '#0891b2', href: '/modules/reports' },
  { icon: Monitor, name: 'Point of Sale', desc: 'Retail & pharmacy checkout', color: '#0d9488', href: '/modules/pos' },
  { icon: UtensilsCrossed, name: 'Restaurant POS', desc: 'Tables, kitchen, orders', color: '#e11d48', href: '/modules/restaurant-pos' },
];

const MENU_INDUSTRIES = [
  { name: 'Textile & Garments', slug: 'textile' },
  { name: 'Freight Forwarding', slug: 'freight-forwarding' },
  { name: 'Pharmaceutical', slug: 'pharmaceutical' },
  { name: 'Manufacturing', slug: 'manufacturing' },
  { name: 'Restaurant / POS', slug: 'restaurant' },
  { name: 'Indenting', slug: 'indenting' },
  { name: 'Rice / Commodity', slug: 'rice' },
  { name: 'Retail & Wholesale', slug: 'retail' },
];

const STEPS = [
  {
    num: '01',
    title: 'Sign Up & Set Up',
    desc: 'Create your organization in minutes. Add your warehouses, products, customers, and team members.',
  },
  {
    num: '02',
    title: 'Configure Your Flow',
    desc: 'Set up your sales routes, pricing lists, approval workflows, and accounting chart of accounts.',
  },
  {
    num: '03',
    title: 'Go Live Instantly',
    desc: 'Start processing orders, managing stock, and generating invoices — all from day one.',
  },
];

const PLANS = [
  {
    name: 'Starter',
    price: '4,999',
    desc: 'Perfect for small businesses',
    features: ['Up to 5 users', '3 Warehouses', 'Sales & Inventory', 'Basic Reports', 'Email support'],
    cta: 'Get Started',
    highlight: false,
    wa: 'Hi%2C%20I%20want%20to%20upgrade%20to%20FlowERP%20Starter%20plan%20(PKR%204%2C999%2Fmo)',
  },
  {
    name: 'Business',
    price: '12,999',
    desc: 'For growing businesses',
    features: ['Up to 25 users', 'Unlimited Warehouses', 'All Modules', 'Advanced Analytics', 'Priority support', 'Custom roles'],
    cta: 'Upgrade Now',
    highlight: true,
    wa: 'Hi%2C%20I%20want%20to%20upgrade%20to%20FlowERP%20Business%20plan%20(PKR%2012%2C999%2Fmo)',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    desc: 'Large-scale operations',
    features: ['Unlimited users', 'Dedicated server', 'Custom integrations', 'On-site training', 'SLA guarantee', 'White label'],
    cta: 'Contact Sales',
    highlight: false,
    wa: 'Hi%2C%20I%20want%20to%20know%20about%20FlowERP%20Enterprise%20plan',
  },
];

// ─── Sub-components ──────────────────────────────────────────────────────────

function FloatingOrb({ className }: { className: string }) {
  return (
    <motion.div
      className={`absolute rounded-full blur-3xl opacity-20 pointer-events-none ${className}`}
      animate={{ scale: [1, 1.15, 1], opacity: [0.15, 0.25, 0.15] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
    />
  );
}

function AnimatedCounter({ target }: { target: string }) {
  const [display, setDisplay] = useState('0');
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observer.disconnect();
      if (isNaN(parseFloat(target))) { setDisplay(target); return; }
      const num = parseFloat(target);
      const suffix = target.replace(String(Math.floor(num)), '');
      let start = 0;
      const step = num / 40;
      const t = setInterval(() => {
        start += step;
        if (start >= num) { setDisplay(target); clearInterval(t); }
        else setDisplay(Math.floor(start) + suffix);
      }, 30);
    }, { threshold: 0.5 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target]);

  return <span ref={ref}>{display}</span>;
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const heroRef    = useRef<HTMLDivElement>(null);
  const titleRef   = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef     = useRef<HTMLDivElement>(null);
  const dashRef    = useRef<HTMLDivElement>(null);
  const cursorRef  = useRef<HTMLDivElement>(null);

  const { scrollY } = useScroll();
  const dashY = useTransform(scrollY, [0, 600], [0, -80]);
  const dashScale = useTransform(scrollY, [0, 600], [1, 0.92]);

  // Nav scroll effect
  useEffect(() => {
    const unsub = scrollY.on('change', v => setScrolled(v > 40));
    return unsub;
  }, [scrollY]);

  // Cursor glow tracking (skipped for reduced-motion / touch)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(hover: none)').matches) return;
    const el = cursorRef.current;
    if (!el) return;
    const onMove = (e: MouseEvent) => {
      el.style.left = e.clientX + 'px';
      el.style.top  = e.clientY + 'px';
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  // GSAP hero entrance
  useEffect(() => {
    if (!titleRef.current) return;
    const ctx = gsap.context(() => {
      gsap.set([titleRef.current, subtitleRef.current, ctaRef.current], { opacity: 0, y: 40 });

      const tl = gsap.timeline({ delay: 0.2 });
      tl.to(titleRef.current, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' })
        .to(subtitleRef.current, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, '-=0.5')
        .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.4');
    });
    return () => ctx.revert();
  }, []);

  // GSAP scroll animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.gsap-fade-up').forEach((el) => {
        gsap.fromTo(el,
          { opacity: 0, y: 50 },
          { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' }
          }
        );
      });

      gsap.utils.toArray<HTMLElement>('.gsap-stagger').forEach((container) => {
        const children = container.querySelectorAll('.gsap-item');
        gsap.fromTo(children,
          { opacity: 0, y: 40 },
          { opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power2.out',
            scrollTrigger: { trigger: container, start: 'top 80%', toggleActions: 'play none none none' }
          }
        );
      });
    });
    return () => ctx.revert();
  }, []);

  return (
    <div className="min-h-screen bg-[#060612] text-white overflow-x-hidden">

      {/* ── Global atmosphere (fixed, behind all content) ── */}
      <div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        {/* Soft mesh base */}
        <div className="absolute inset-0" style={{
          background: `
            radial-gradient(ellipse 80% 50% at 15% 12%, rgba(124,58,237,.10) 0%, transparent 55%),
            radial-gradient(ellipse 70% 45% at 85% 30%, rgba(37,99,235,.07) 0%, transparent 52%),
            radial-gradient(ellipse 60% 45% at 50% 100%, rgba(249,115,22,.045) 0%, transparent 60%)
          `
        }} />
        {/* Aurora orbs */}
        <div className="lp-orb" style={{
          width: 900, height: 720, top: -240, left: -220,
          background: 'radial-gradient(ellipse, rgba(124,58,237,.9) 0%, transparent 66%)',
          filter: 'blur(100px)', animation: 'lp-aurora-1 34s ease-in-out infinite', opacity: .16,
        }} />
        <div className="lp-orb" style={{
          width: 760, height: 760, top: '22%', right: -260,
          background: 'radial-gradient(ellipse, rgba(37,99,235,.85) 0%, transparent 66%)',
          filter: 'blur(110px)', animation: 'lp-aurora-2 29s ease-in-out infinite', opacity: .12,
        }} />
        <div className="lp-orb" style={{
          width: 640, height: 620, bottom: '4%', left: '20%',
          background: 'radial-gradient(ellipse, rgba(147,51,234,.8) 0%, transparent 66%)',
          filter: 'blur(92px)', animation: 'lp-aurora-3 41s ease-in-out infinite', opacity: .10,
        }} />
        {/* Light rays from top */}
        <div className="lp-rays" />
        {/* Very subtle grid */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(124,58,237,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(124,58,237,.025) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 100% 60% at 50% 0%, #000 0%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 100% 60% at 50% 0%, #000 0%, transparent 75%)',
        }} />
      </div>
      <div className="lp-grain" aria-hidden />
      <div ref={cursorRef} className="lp-cursor-glow" aria-hidden />

      {/* ── Navbar ── */}
      <motion.nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? 'bg-[#060612]/90 backdrop-blur-xl border-b border-white/5 shadow-xl' : ''
        }`}
        initial={{ y: -80 }} animate={{ y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/30"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">
              Flow<span className="text-violet-400">ERP</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {/* Products mega-menu */}
            <div
              className="relative"
              onMouseEnter={() => setProductsOpen(true)}
              onMouseLeave={() => setProductsOpen(false)}
            >
              <button
                className="lp-focus flex items-center gap-1 text-sm text-gray-400 hover:text-white transition-colors duration-200 font-medium"
                onClick={() => setProductsOpen(o => !o)}
                aria-expanded={productsOpen}
              >
                Products
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${productsOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {productsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute top-full left-1/2 -translate-x-1/2 pt-4 w-[640px]"
                  >
                    <div
                      className="rounded-2xl p-5 grid grid-cols-2 gap-5 border border-white/10"
                      style={{
                        background: 'linear-gradient(180deg, #14101f 0%, #0c0a16 100%)',
                        boxShadow: '0 24px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.04), inset 0 1px 0 rgba(255,255,255,.06)',
                      }}
                    >
                      {/* Modules */}
                      <div>
                        <p className="text-[11px] font-bold text-violet-400 uppercase tracking-widest mb-3 px-2">Core Modules</p>
                        <div className="space-y-0.5">
                          {MENU_MODULES.map(({ icon: Icon, name, desc, color, href }) => (
                            <Link key={name} href={href} onClick={() => setProductsOpen(false)}
                              className="flex items-start gap-3 p-2 rounded-xl hover:bg-white/5 transition-colors group">
                              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                                style={{ background: `${color}1f`, border: `1px solid ${color}3d` }}>
                                <Icon className="w-4 h-4" style={{ color }} />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold text-white group-hover:text-violet-300 transition-colors">{name}</span>
                                <span className="block text-xs text-gray-500 leading-tight">{desc}</span>
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>

                      {/* Industries */}
                      <div className="border-l border-white/8 pl-5">
                        <p className="text-[11px] font-bold text-violet-400 uppercase tracking-widest mb-3 px-2">By Industry</p>
                        <div className="space-y-0.5">
                          {MENU_INDUSTRIES.map(({ name, slug }) => (
                            <Link key={slug} href={`/industries/${slug}`} onClick={() => setProductsOpen(false)}
                              className="flex items-center justify-between px-2 py-1.5 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors group">
                              {name}
                              <ArrowRight className="w-3.5 h-3.5 text-gray-600 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                            </Link>
                          ))}
                        </div>
                        <Link href="/industries" onClick={() => setProductsOpen(false)}
                          className="mt-3 flex items-center gap-1.5 px-2 text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors">
                          See all 18 industries <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {NAV_LINKS.map(l => (
              <a key={l.label} href={l.href}
                className="text-sm text-gray-400 hover:text-white transition-colors duration-200 font-medium">
                {l.label}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link href="/login"
              className="lp-focus text-sm text-gray-300 hover:text-white font-medium transition-colors px-4 py-2 rounded-xl hover:bg-white/5">
              Sign In
            </Link>
            <Link href="/register"
              className="lp-focus lp-btn-glow flex items-center gap-2 text-sm font-semibold px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 shadow-lg shadow-violet-500/25 transition-all duration-200 hover:shadow-violet-500/40 hover:scale-105">
              <Play className="w-3.5 h-3.5" /> Try Demo
            </Link>
          </div>

          <button className="md:hidden p-2 text-gray-400 hover:text-white" onClick={() => setMenuOpen(p => !p)}>
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-[#0a0a1a] border-t border-white/5 px-6 py-4 space-y-3"
            >
              {NAV_LINKS.map(l => (
                <a key={l.label} href={l.href} onClick={() => setMenuOpen(false)}
                  className="block text-sm text-gray-400 hover:text-white py-1.5 font-medium">
                  {l.label}
                </a>
              ))}

              {/* Industries */}
              <div className="pt-3 border-t border-white/5">
                <p className="text-[11px] font-bold text-violet-400 uppercase tracking-widest mb-2">By Industry</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {MENU_INDUSTRIES.map(({ name, slug }) => (
                    <Link key={slug} href={`/industries/${slug}`} onClick={() => setMenuOpen(false)}
                      className="block text-sm text-gray-400 hover:text-white py-1">
                      {name}
                    </Link>
                  ))}
                </div>
                <Link href="/industries" onClick={() => setMenuOpen(false)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400">
                  See all 18 industries →
                </Link>
              </div>

              <div className="pt-3 border-t border-white/5 flex flex-col gap-2">
                <Link href="/login" className="text-sm text-gray-300 text-center py-2">Sign In</Link>
                <Link href="/register" className="text-sm font-semibold text-center py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600">
                  Try Demo Free
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      {/* ── Content (above atmosphere) ── */}
      <div className="relative z-10">

      {/* ── Hero ── */}
      <section ref={heroRef} className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-24 pb-16 overflow-hidden">
        {/* Background grid */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:60px_60px]" />

        {/* Orbs */}
        <FloatingOrb className="w-[600px] h-[600px] bg-violet-600 -top-32 -left-32" />
        <FloatingOrb className="w-[400px] h-[400px] bg-blue-600 top-1/2 -right-20" />
        <FloatingOrb className="w-[300px] h-[300px] bg-purple-700 bottom-20 left-1/4" />

        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-8 backdrop-blur-sm"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          Trusted by Businesses Worldwide
        </motion.div>

        {/* Title */}
        <h1 ref={titleRef}
          className="text-center text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-extrabold leading-tight max-w-5xl mx-auto mb-6"
          style={{ opacity: 0 }}
        >
          The ERP That{' '}
          <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Moves
          </span>{' '}
          As Fast As{' '}
          <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
            Your Business
          </span>
        </h1>

        {/* Subtitle */}
        <p ref={subtitleRef}
          className="text-center text-gray-400 text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed"
          style={{ opacity: 0 }}
        >
          FlowERP connects your sales, inventory, distribution, finance, and HR in one seamless system —
          built for speed, scale, and simplicity.
        </p>

        {/* CTAs */}
        <div ref={ctaRef} className="flex flex-col sm:flex-row items-center gap-4 mb-20" style={{ opacity: 0 }}>
          <Link href="/audit"
            className="lp-focus lp-btn-glow group flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 font-semibold text-base shadow-2xl shadow-orange-500/30 transition-all duration-300 hover:shadow-orange-500/50 hover:scale-105">
            <ClipboardCheck className="w-4 h-4" />
            Get FREE Business Operations Audit
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
          <Link href="/demo"
            className="lp-focus flex items-center gap-2 px-8 py-4 rounded-2xl border border-white/10 hover:border-white/20 text-gray-300 hover:text-white font-medium text-base transition-all duration-200 hover:bg-white/5 lp-glass">
            <Play className="w-4 h-4" />
            Watch Demo
          </Link>
        </div>

        {/* Dashboard mockup */}
        <motion.div ref={dashRef} style={{ y: dashY, scale: dashScale }} className="relative w-full max-w-5xl mx-auto">
         <motion.div
           initial={{ opacity: 0, y: 60 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ delay: 0.55, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
         >
          <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-violet-500/10"
            style={{ boxShadow: '0 40px 90px -20px rgba(0,0,0,.6), 0 0 60px rgba(124,58,237,.14), inset 0 1px 0 rgba(255,255,255,.08)' }}>
            {/* Fake browser bar */}
            <div className="bg-[#111128] border-b border-white/5 px-4 py-3 flex items-center gap-3">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/70" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
                <div className="w-3 h-3 rounded-full bg-green-500/70" />
              </div>
              <div className="flex-1 bg-white/5 rounded-lg h-6 flex items-center px-3">
                <span className="text-[11px] text-gray-500 font-mono">flowerp.suvora.tech/dashboard</span>
              </div>
            </div>
            {/* Dashboard preview */}
            <div className="bg-[#0d0d24] p-4 min-h-[360px] sm:min-h-[440px]">
              <div className="flex gap-3 h-full">
                {/* Sidebar */}
                <div className="hidden sm:flex flex-col gap-1 w-36 shrink-0">
                  {['Dashboard','Sales','Inventory','Finance','HR','Reports'].map((m, i) => (
                    <div key={m} className={`px-3 py-2 rounded-lg text-xs font-medium ${i === 0 ? 'bg-violet-600/30 text-violet-300' : 'text-gray-600 hover:text-gray-400'}`}>
                      {m}
                    </div>
                  ))}
                </div>
                {/* Main area */}
                <div className="flex-1 space-y-3">
                  {/* Stat cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Revenue', val: '$2.4M', color: 'text-violet-400' },
                      { label: 'Orders', val: '184', color: 'text-blue-400' },
                      { label: 'Stock Value', val: '$8.1M', color: 'text-emerald-400' },
                      { label: 'Pending', val: '23', color: 'text-orange-400' },
                    ].map(s => (
                      <div key={s.label} className="bg-white/3 border border-white/5 rounded-xl p-3">
                        <p className="text-[10px] text-gray-600 mb-1">{s.label}</p>
                        <p className={`text-sm font-bold ${s.color}`}>{s.val}</p>
                      </div>
                    ))}
                  </div>
                  {/* Chart bar */}
                  <div className="bg-white/3 border border-white/5 rounded-xl p-3">
                    <p className="text-[10px] text-gray-500 mb-2">Sales Last 7 Days</p>
                    <div className="flex items-end gap-1 h-16">
                      {[40, 65, 45, 80, 55, 90, 72].map((h, i) => (
                        <motion.div key={i}
                          className="flex-1 bg-gradient-to-t from-violet-600 to-violet-400 rounded-sm opacity-70"
                          style={{ height: `${h}%` }}
                          initial={{ height: 0 }}
                          animate={{ height: `${h}%` }}
                          transition={{ delay: 1.2 + i * 0.08, duration: 0.5, ease: 'easeOut' }}
                        />
                      ))}
                    </div>
                  </div>
                  {/* Table rows */}
                  <div className="bg-white/3 border border-white/5 rounded-xl overflow-hidden">
                    <div className="px-3 py-2 border-b border-white/5">
                      <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">Recent Orders</p>
                    </div>
                    {[
                      { num: 'SO-2025-0084', cust: 'Ahmed Traders', amt: '45,200', status: 'dispatched' },
                      { num: 'SO-2025-0083', cust: 'City Mart', amt: '23,800', status: 'confirmed' },
                      { num: 'SO-2025-0082', cust: 'Al-Noor', amt: '67,500', status: 'invoiced' },
                    ].map(r => (
                      <div key={r.num} className="flex items-center gap-3 px-3 py-2 border-b border-white/3 last:border-0">
                        <span className="text-[10px] text-gray-500 font-mono">{r.num}</span>
                        <span className="text-[10px] text-gray-400 flex-1">{r.cust}</span>
                        <span className="text-[10px] text-gray-300">${r.amt}</span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                          r.status === 'invoiced' ? 'bg-emerald-500/20 text-emerald-400' :
                          r.status === 'dispatched' ? 'bg-blue-500/20 text-blue-400' :
                          'bg-violet-500/20 text-violet-400'
                        }`}>{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
         </motion.div>
          {/* Glow under mockup */}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-2/3 h-20 bg-violet-600/20 blur-2xl rounded-full" />
        </motion.div>
      </section>

      {/* ── FREE Business Operations Audit ── */}
      <section className="py-28 px-6 relative overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #060612 0%, #0c0820 55%, #060612 100%)' }}>

        {/* Subtle background glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] rounded-full bg-orange-600/6 blur-3xl" />
          <div className="absolute top-1/4 right-0 w-[300px] h-[300px] rounded-full bg-violet-700/8 blur-3xl" />
        </div>

        <div className="relative max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">

            {/* Left — Copy */}
            <div className="gsap-fade-up">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 bg-orange-500/10 border border-orange-500/25 text-orange-300 text-xs font-bold px-4 py-2 rounded-full mb-6 uppercase tracking-wider">
                <ClipboardCheck className="w-3.5 h-3.5" />
                100% Free · Limited Slots Available
              </div>

              <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight mb-5">
                Discover{' '}
                <span className="bg-gradient-to-r from-orange-400 to-rose-400 bg-clip-text text-transparent">
                  Hidden Inefficiencies
                </span>{' '}
                in Your Business
              </h2>

              <p className="text-gray-400 text-lg leading-relaxed mb-8 max-w-lg">
                Our experts will review your sales, inventory, finance and operations
                and prepare a personalized improvement report.
              </p>

              {/* Trust badges */}
              <div className="flex flex-wrap gap-3 mb-10">
                {[
                  'Free Consultation',
                  'No Obligation',
                  'Personalized Report',
                ].map(badge => (
                  <div key={badge}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-gray-300 text-sm">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {badge}
                  </div>
                ))}
              </div>

              <Link href="/audit"
                className="group inline-flex items-center gap-3 px-9 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 font-bold text-base shadow-2xl shadow-orange-500/25 transition-all duration-300 hover:shadow-orange-500/40 hover:scale-105">
                <ClipboardCheck className="w-5 h-5" />
                Get My FREE Audit
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Right — Benefits card */}
            <motion.div
              className="gsap-fade-up relative"
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
            >
              <div className="relative rounded-3xl lp-glass backdrop-blur-sm p-8 overflow-hidden">
                {/* Card accent line */}
                <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent" />

                <p className="text-xs font-bold text-orange-400 uppercase tracking-widest mb-6">
                  What We Review
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 gsap-stagger">
                  {[
                    { icon: ShoppingCart, label: 'Sales Review',                    color: 'text-violet-400',  bg: 'bg-violet-500/10' },
                    { icon: Box,          label: 'Inventory Analysis',              color: 'text-blue-400',    bg: 'bg-blue-500/10'   },
                    { icon: FileText,     label: 'Finance Review',                  color: 'text-emerald-400', bg: 'bg-emerald-500/10'},
                    { icon: Users,        label: 'HR Review',                       color: 'text-pink-400',    bg: 'bg-pink-500/10'   },
                    { icon: TrendingUp,   label: 'Business Automation Opportunities',color: 'text-orange-400', bg: 'bg-orange-500/10' },
                    { icon: BarChart3,    label: 'Personalized Recommendations',   color: 'text-cyan-400',    bg: 'bg-cyan-500/10'   },
                  ].map(({ icon: Icon, label, color, bg }) => (
                    <div key={label} className="gsap-item flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/10 transition-colors">
                      <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`w-4 h-4 ${color}`} />
                      </div>
                      <span className="text-sm text-gray-300 font-medium leading-tight">{label}</span>
                    </div>
                  ))}
                </div>

                {/* Bottom note */}
                <div className="mt-6 pt-5 border-t border-white/5 flex items-center gap-2 text-sm text-gray-500">
                  <Shield className="w-4 h-4 text-gray-600 shrink-0" />
                  Your information is confidential and used only for the audit.
                </div>
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="py-16 border-y border-white/5 bg-white/[0.01]">
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 gsap-stagger">
          {STATS.map(({ value, label, icon: Icon }) => (
            <div key={label} className="gsap-item text-center">
              <Icon className="w-5 h-5 text-violet-400 mx-auto mb-2 opacity-70" />
              <p className="text-3xl font-extrabold text-white mb-1">
                <AnimatedCounter target={value} />
              </p>
              <p className="text-sm text-gray-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16 gsap-fade-up">
            <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">What You Get</span>
            <h2 className="text-4xl sm:text-5xl font-extrabold mb-4">Everything in One System</h2>
            <p className="text-gray-400 max-w-xl mx-auto text-lg">No more juggling spreadsheets, WhatsApp, and disconnected apps. FlowERP unifies your entire operation.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 gsap-stagger">
            {FEATURES.map(({ icon: Icon, color, title, desc }) => (
              <motion.div
                key={title}
                className="gsap-item group relative lp-glass rounded-2xl p-6 cursor-default overflow-hidden"
                whileHover={{ y: -4 }}
              >
                <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-4 shadow-lg`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-bold text-white text-lg mb-2">{title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{desc}</p>
                <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300 pointer-events-none rounded-2xl`} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how" className="py-28 px-6 bg-white/[0.015]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16 gsap-fade-up">
            <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">Simple Setup</span>
            <h2 className="text-4xl sm:text-5xl font-extrabold mb-4">Up & Running in Hours</h2>
            <p className="text-gray-400 text-lg">Not weeks. Not months. FlowERP is designed for fast deployment.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 gsap-stagger">
            {STEPS.map(({ num, title, desc }) => (
              <div key={num} className="gsap-item relative">
                <div className="text-6xl font-black text-white/[0.04] mb-4 font-mono">{num}</div>
                <div className="absolute top-3 left-0 w-8 h-8 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
                  <span className="text-violet-400 text-xs font-bold">{num}</span>
                </div>
                <h3 className="font-bold text-white text-lg mt-2 mb-2">{title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Modules Orbit ── */}
      <section id="modules" className="py-28 px-6 overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16 gsap-fade-up">
            <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">Full Coverage</span>
            <h2 className="text-4xl sm:text-5xl font-extrabold mb-4">10 Integrated Modules</h2>
            <p className="text-gray-400 text-lg">Every department, one login.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 gsap-stagger">
            {MODULES.map(({ icon: Icon, name, color }) => (
              <motion.div
                key={name}
                className="gsap-item flex flex-col items-center gap-3 lp-glass rounded-2xl p-6"
                whileHover={{ scale: 1.05, y: -4 }}
              >
                <div className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{ background: `${color}22`, border: `1px solid ${color}44` }}>
                  <Icon className="w-5 h-5" style={{ color }} />
                </div>
                <span className="text-sm font-semibold text-gray-300">{name}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="py-28 px-6 bg-white/[0.015]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16 gsap-fade-up">
            <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">Pricing</span>
            <h2 className="text-4xl sm:text-5xl font-extrabold mb-4">Simple, Transparent Plans</h2>
            <p className="text-gray-400 text-lg">Transparent monthly pricing. No hidden fees.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 gsap-stagger">
            {PLANS.map(({ name, price, desc, features, cta, highlight, wa }) => (
              <motion.div
                key={name}
                className={`gsap-item relative rounded-2xl p-7 flex flex-col ${
                  highlight
                    ? 'bg-gradient-to-b from-violet-600/20 to-purple-900/20 border-2 border-violet-500/50 shadow-2xl shadow-violet-500/10'
                    : 'lp-glass'
                }`}
                whileHover={{ y: -6 }}
              >
                {highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-xs font-bold px-4 py-1 rounded-full">
                    Most Popular
                  </div>
                )}
                <div className="mb-6">
                  <p className="text-sm font-semibold text-gray-400 mb-1">{name}</p>
                  <div className="flex items-end gap-1">
                    {price === 'Custom' ? (
                      <span className="text-3xl font-extrabold text-white">Custom</span>
                    ) : (
                      <>
                        <span className="text-2xl font-bold text-white">PKR</span>
                        <span className="text-4xl font-extrabold text-white">{price}</span>
                        <span className="text-gray-500 text-sm mb-1">/mo</span>
                      </>
                    )}
                  </div>
                  <p className="text-gray-500 text-xs mt-1">{desc}</p>
                </div>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {features.map(f => (
                    <li key={f} className="flex items-center gap-2.5 text-sm text-gray-300">
                      <Check className="w-4 h-4 text-violet-400 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <a href={`https://wa.me/923021234790?text=${wa}`}
                  target="_blank" rel="noopener noreferrer"
                  className={`text-center py-3 rounded-xl text-sm font-semibold transition-all duration-200 block ${
                    highlight
                      ? 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40'
                      : 'border border-white/15 hover:border-white/25 text-gray-300 hover:text-white hover:bg-white/5'
                  }`}>
                  {cta}
                </a>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Industries Served ── */}
      <section className="py-20 px-6 bg-white/[0.015]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12 gsap-fade-up">
            <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-3">Industries We Serve</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Built for Every Business Type</h2>
            <p className="text-gray-400 max-w-xl mx-auto">18 industry presets — your modules, workflows, and reports auto-configure at signup.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {INDUSTRY_LOGOS.map((ind) => (
              <div key={ind}
                className="px-4 py-2.5 rounded-xl lp-glass text-sm text-gray-300 hover:text-white cursor-default">
                {ind}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12 gsap-fade-up">
            <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-3">Customer Stories</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Trusted by Real Businesses</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(({ quote, name, title, industry }) => (
              <div key={name}
                className="lp-glass rounded-2xl p-6">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => <Star key={i} className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />)}
                </div>
                <p className="text-gray-300 text-sm leading-relaxed mb-5">&ldquo;{quote}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                    {name.split(" ").map(n => n[0]).join("")}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{name}</p>
                    <p className="text-xs text-gray-500">{title}</p>
                  </div>
                  <span className="ml-auto text-xs text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full">{industry}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="py-28 px-6">
        <div className="max-w-4xl mx-auto text-center gsap-fade-up">
          <div className="relative rounded-3xl overflow-hidden p-12 border border-violet-500/20"
            style={{ background: 'radial-gradient(ellipse at center, rgba(124,58,237,0.15) 0%, rgba(6,6,18,0.8) 70%)' }}>
            <FloatingOrb className="w-72 h-72 bg-violet-600 -top-20 -left-20" />
            <FloatingOrb className="w-48 h-48 bg-purple-600 -bottom-10 -right-10" />
            <div className="relative">
              <div className="flex items-center justify-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />)}
              </div>
              <h2 className="text-4xl sm:text-5xl font-extrabold mb-4">
                Ready to Transform<br />Your Operations?
              </h2>
              <p className="text-gray-400 text-lg mb-10 max-w-xl mx-auto">
                Join businesses around the world already running on FlowERP. Try it free — no credit card, no commitment.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/register"
                  className="lp-focus lp-btn-glow group flex items-center gap-3 px-10 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-bold text-base shadow-2xl shadow-violet-500/30 hover:shadow-violet-500/50 transition-all duration-300 hover:scale-105">
                  <Play className="w-4 h-4" /> Start Free Trial
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link href="/login"
                  className="lp-focus flex items-center gap-2 px-8 py-4 rounded-2xl border border-white/15 hover:border-white/25 text-gray-300 hover:text-white font-medium transition-all duration-200 hover:bg-white/5">
                  Sign In to Existing Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Complete Software Suite (SEO) ── */}
      <section className="py-20 px-6 bg-[#0a0a0f] border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-3">Complete Business Software Suite</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">FlowERP replaces dozens of separate software tools. One system for your entire business — built for Pakistan.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 mb-12">
            {[
              { icon: UtensilsCrossed, color: '#f97316', title: "Restaurant Management System", desc: "Table management, KOT, kitchen display, waiter app, daily sales, recipe costing and delivery management for Pakistani restaurants.", href: "/industries/restaurant" },
              { icon: HeartPulse, color: '#ec4899', title: "Hospital Management System", desc: "OPD, IPD, patient records, pharmacy, lab, billing and doctor scheduling — complete healthcare software for clinics and hospitals in Pakistan.", href: "/industries/hospital" },
              { icon: Ship, color: '#0891b2', title: "Freight Forwarding Software", desc: "Shipment tracking, job costing, BL management, customs documentation, agent commissions and multi-currency invoicing for freight forwarders.", href: "/industries/freight-forwarding" },
              { icon: Monitor, color: '#2563eb', title: "POS / Point of Sale Software", desc: "Fast point of sale software for retail shops, pharmacies and restaurants in Pakistan. Barcode scanning, cash drawer, receipt printing.", href: "/industries/pos" },
              { icon: GraduationCap, color: '#7c3aed', title: "School Management System", desc: "Student records, fee collection, attendance, timetable, exam results and parent portal for schools and colleges in Pakistan.", href: "/industries/school" },
              { icon: Shirt, color: '#db2777', title: "Textile ERP Software", desc: "Fabric inventory, weaving orders, production tracking, quality control and payroll for textile mills and garment factories.", href: "/industries/textile" },
              { icon: Pill, color: '#059669', title: "Pharmaceutical Software", desc: "Batch tracking, expiry management, DRAP compliance, sales rep tracking for pharmaceutical manufacturers and distributors.", href: "/industries/pharmaceutical" },
              { icon: Factory, color: '#d97706', title: "Manufacturing ERP", desc: "Bill of materials, production orders, raw material planning, quality control and cost tracking for manufacturers.", href: "/industries/manufacturing" },
              { icon: Boxes, color: '#2563eb', title: "Inventory Management System", desc: "Real-time stock tracking, multi-warehouse, barcode scanning, low stock alerts for all types of businesses in Pakistan.", href: "/industries/trading" },
              { icon: Building2, color: '#7c3aed', title: "Real Estate Software", desc: "Project tracking, unit inventory, payment plans, contractor management and commission tracking for real estate developers.", href: "/industries/real-estate" },
              { icon: Wheat, color: '#ca8a04', title: "Rice Mill ERP", desc: "Paddy procurement, grade-wise stock, milling orders, commodity sales and export documentation for rice mills.", href: "/industries/rice" },
              { icon: Store, color: '#0891b2', title: "Retail & Wholesale Software", desc: "Multi-branch POS, customer loyalty, supplier management and stock control for retail and wholesale businesses.", href: "/industries/retail" },
            ].map(({ icon: Icon, color, title, desc, href }) => (
              <Link key={title} href={href}
                className="lp-glass rounded-2xl p-5 group block">
                <div className="flex items-center gap-3 mb-2">
                  <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: `${color}1f`, border: `1px solid ${color}3d` }}>
                    <Icon className="w-4 h-4" style={{ color }} />
                  </span>
                  <h3 className="font-semibold text-white text-sm group-hover:text-violet-300 transition-colors">{title}</h3>
                </div>
                <p className="text-gray-500 text-xs leading-relaxed">{desc}</p>
              </Link>
            ))}
          </div>
          <div className="text-center">
            <p className="text-gray-500 text-sm mb-4">All modules included. One subscription. PKR pricing.</p>
            <Link href="/register" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white transition-colors">
              Start Free Trial <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Suvora Tech Credit (SEO cross-link) ── */}
      <section className="py-10 px-6 bg-[#07070d] border-t border-white/5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-gray-400 text-sm">FlowERP is built by <a href="https://suvora.tech" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:text-violet-300 font-semibold">Suvora Tech</a> — Best Software House in Karachi, Pakistan</p>
            <p className="text-gray-600 text-xs mt-1">Web development · ERP software · Mobile apps · AI solutions · SaaS development · Karachi, Pakistan</p>
          </div>
          <a href="https://suvora.tech" target="_blank" rel="noopener noreferrer"
            className="px-4 py-2 rounded-lg border border-white/10 text-gray-400 hover:text-white hover:border-violet-500/30 text-sm transition-colors flex-shrink-0">
            Visit Suvora Tech →
          </a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/5 py-16 px-6">
        <div className="max-w-6xl mx-auto">
          {/* SEO link grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">Industries</p>
              <div className="space-y-2">
                {[
                  { href: "/industries/textile", label: "Textile ERP" },
                  { href: "/industries/freight-forwarding", label: "Freight ERP" },
                  { href: "/industries/manufacturing", label: "Manufacturing ERP" },
                  { href: "/industries/restaurant", label: "Restaurant POS" },
                  { href: "/industries/indenting", label: "Indenting ERP" },
                  { href: "/industries/pharmaceutical", label: "Pharma ERP" },
                ].map(l => <Link key={l.href} href={l.href} className="block text-sm text-gray-600 hover:text-gray-300 transition-colors">{l.label}</Link>)}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">More Industries</p>
              <div className="space-y-2">
                {[
                  { href: "/industries/steel", label: "Steel ERP" },
                  { href: "/industries/trading", label: "Trading ERP" },
                  { href: "/industries/rice", label: "Rice Mill ERP" },
                  { href: "/industries/paint", label: "Paint Industry ERP" },
                ].map(l => <Link key={l.href} href={l.href} className="block text-sm text-gray-600 hover:text-gray-300 transition-colors">{l.label}</Link>)}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">By City</p>
              <div className="space-y-2">
                {[
                  { href: "/cities/lahore", label: "ERP Lahore" },
                  { href: "/cities/karachi", label: "ERP Karachi" },
                  { href: "/cities/faisalabad", label: "ERP Faisalabad" },
                  { href: "/cities/sialkot", label: "ERP Sialkot" },
                  { href: "/cities/islamabad", label: "ERP Islamabad" },
                  { href: "/cities/gujranwala", label: "ERP Gujranwala" },
                ].map(l => <Link key={l.href} href={l.href} className="block text-sm text-gray-600 hover:text-gray-300 transition-colors">{l.label}</Link>)}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">Resources</p>
              <div className="space-y-2">
                {[
                  { href: "/blog", label: "Blog" },
                  { href: "/blog/best-erp-software-pakistan-2025", label: "Best ERP Pakistan 2025" },
                  { href: "/blog/indenting-software-pakistan", label: "Indenting Software Guide" },
                  { href: "/support", label: "Support" },
                  { href: "/privacy", label: "Privacy Policy" },
                  { href: "/terms", label: "Terms of Service" },
                ].map(l => <Link key={l.href} href={l.href} className="block text-sm text-gray-600 hover:text-gray-300 transition-colors">{l.label}</Link>)}
              </div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-8 border-t border-white/5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold text-white">Flow<span className="text-violet-400">ERP</span></span>
              <span className="text-gray-600 text-sm ml-2">by Suvora Tech</span>
            </div>
            <p className="text-gray-600 text-xs text-center">Best ERP Software in Pakistan · Lahore · Karachi · Faisalabad · Sialkot</p>
            <p className="text-gray-700 text-xs">© 2026 Suvora Tech. All rights reserved.</p>
          </div>
        </div>
      </footer>

      </div>{/* /content */}
    </div>
  );
}
