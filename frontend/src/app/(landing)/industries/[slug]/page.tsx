import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { INDUSTRY_SEO } from "@/lib/seo-content";
import {
  Check, ArrowRight, Star, AlertTriangle, Zap,
  Shirt, Ship, Pill, Factory, UtensilsCrossed, Handshake, Wheat,
  Store, Building2, FlaskConical, Car, ShoppingBag, HeartPulse,
  Monitor, GraduationCap, Layers,
} from "lucide-react";

interface Props { params: { slug: string } }

// Per-industry Lucide icon (replaces emoji icons for a professional look)
const INDUSTRY_ICON: Record<string, typeof Layers> = {
  textile: Shirt,
  "freight-forwarding": Ship,
  pharmaceutical: Pill,
  manufacturing: Factory,
  restaurant: UtensilsCrossed,
  indenting: Handshake,
  steel: Layers,
  trading: Store,
  rice: Wheat,
  paint: FlaskConical,
  "real-estate": Building2,
  chemical: FlaskConical,
  automotive: Car,
  ecommerce: ShoppingBag,
  retail: Store,
  hospital: HeartPulse,
  pos: Monitor,
  school: GraduationCap,
};

export async function generateStaticParams() {
  return Object.keys(INDUSTRY_SEO).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ind = INDUSTRY_SEO[params.slug];
  if (!ind) return {};
  return {
    title: ind.metaTitle,
    description: ind.metaDesc,
    keywords: ind.keywords,
    openGraph: {
      title: ind.metaTitle,
      description: ind.metaDesc,
      url: `https://flowerp.codelabs.space/industries/${ind.slug}`,
    },
    alternates: { canonical: `https://flowerp.codelabs.space/industries/${ind.slug}` },
  };
}

export default function IndustryPage({ params }: Props) {
  const ind = INDUSTRY_SEO[params.slug];
  if (!ind) notFound();

  const IndIcon = INDUSTRY_ICON[params.slug] ?? Layers;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: ind.metaTitle,
    description: ind.metaDesc,
    url: `https://flowerp.codelabs.space/industries/${ind.slug}`,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://flowerp.codelabs.space" },
        { "@type": "ListItem", position: 2, name: "Industries", item: "https://flowerp.codelabs.space/#industries" },
        { "@type": "ListItem", position: 3, name: ind.name, item: `https://flowerp.codelabs.space/industries/${ind.slug}` },
      ],
    },
    mainEntity: {
      "@type": "FAQPage",
      mainEntity: ind.faqs.map(f => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="relative min-h-screen bg-[#060612] text-white overflow-x-hidden">
        {/* Atmosphere */}
        <div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute inset-0" style={{
            background: `radial-gradient(ellipse 80% 50% at 15% 8%, rgba(124,58,237,.10) 0%, transparent 55%),
                         radial-gradient(ellipse 70% 45% at 85% 20%, rgba(37,99,235,.06) 0%, transparent 52%)`
          }} />
          <div className="lp-orb" style={{
            width: 760, height: 620, top: -200, left: -180,
            background: "radial-gradient(ellipse, rgba(124,58,237,.9) 0%, transparent 66%)",
            filter: "blur(100px)", animation: "lp-aurora-1 34s ease-in-out infinite", opacity: .14,
          }} />
        </div>

        <div className="relative z-10">
        {/* Nav */}
        <nav className="fixed top-0 inset-x-0 z-50 border-b border-white/5 bg-[#060612]/85 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/30" style={{ background: "linear-gradient(135deg,#7c3aed,#f97316)" }}>
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold text-white">Flow<span className="text-violet-400">ERP</span></span>
            </Link>
            <div className="flex items-center gap-4">
              <Link href="/#pricing" className="text-sm text-gray-400 hover:text-white transition-colors">Pricing</Link>
              <Link href="/register" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold transition-colors">
                Free Trial
              </Link>
            </div>
          </div>
        </nav>

        {/* Hero */}
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
              <IndIcon className="w-4 h-4" />
              {ind.name} ERP Software
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6">
              {ind.heroTitle}
            </h1>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
              {ind.heroDesc}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/register"
                className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold text-base shadow-xl shadow-violet-500/25 transition-all hover:scale-105">
                Start Free Trial
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-sm text-gray-500">14-day free trial · No credit card · Setup in 30 minutes</p>
            </div>
            {/* Cities */}
            <p className="text-xs text-gray-600 mt-6">
              Used by businesses in: {ind.cities.join(" · ")}
            </p>
          </div>

          {/* Product mockup — illustrative UI tailored to this industry */}
          <div className="relative w-full max-w-5xl mx-auto mt-16">
            <div
              className="relative rounded-2xl overflow-hidden border border-white/10"
              style={{ boxShadow: "0 40px 90px -20px rgba(0,0,0,.6), 0 0 60px rgba(124,58,237,.14), inset 0 1px 0 rgba(255,255,255,.08)" }}
            >
              {/* Browser chrome */}
              <div className="bg-[#111128] border-b border-white/5 px-4 py-3 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500/70" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
                  <div className="w-3 h-3 rounded-full bg-green-500/70" />
                </div>
                <div className="flex-1 bg-white/5 rounded-lg h-6 flex items-center px-3">
                  <span className="text-[11px] text-gray-500 font-mono">flowerp.codelabs.space/{ind.slug}</span>
                </div>
              </div>
              <div className="bg-[#0d0d24] p-4 min-h-[340px]">
                <div className="flex gap-3">
                  {/* Sidebar — this industry's modules */}
                  <div className="hidden sm:flex flex-col gap-1 w-40 shrink-0">
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-600/30 text-violet-300 text-xs font-medium">
                      <IndIcon className="w-3.5 h-3.5" /> {ind.name.split(" ")[0]}
                    </div>
                    {ind.modules.slice(0, 6).map((m) => (
                      <div key={m} className="px-3 py-2 rounded-lg text-xs font-medium text-gray-600">{m}</div>
                    ))}
                  </div>
                  {/* Main area */}
                  <div className="flex-1 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: "Revenue", val: "₨ 2.4M", color: "text-violet-400" },
                        { label: "Orders", val: "184", color: "text-blue-400" },
                        { label: "Stock Value", val: "₨ 8.1M", color: "text-emerald-400" },
                        { label: "Pending", val: "23", color: "text-orange-400" },
                      ].map((s) => (
                        <div key={s.label} className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                          <p className="text-[10px] text-gray-600 mb-1">{s.label}</p>
                          <p className={`text-sm font-bold ${s.color}`}>{s.val}</p>
                        </div>
                      ))}
                    </div>
                    {/* Feature rows for this industry */}
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl overflow-hidden">
                      <div className="px-3 py-2 border-b border-white/5">
                        <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">
                          {ind.name} Workflow
                        </p>
                      </div>
                      {ind.features.slice(0, 4).map((f) => (
                        <div key={f.title} className="flex items-center gap-3 px-3 py-2.5 border-b border-white/[0.04] last:border-0">
                          <span className="w-5 h-5 rounded-md bg-green-500/15 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 text-green-400" />
                          </span>
                          <span className="text-[11px] text-gray-300 font-medium flex-1">{f.title}</span>
                          <span className="text-[9px] text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded-full">active</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-2/3 h-20 bg-violet-600/20 blur-2xl rounded-full" />
          </div>
        </section>

        {/* Problems */}
        <section className="py-16 px-6 bg-white/[0.015]">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-3">
              Common Problems in {ind.name} Business
            </h2>
            <p className="text-gray-400 text-center mb-12">Problems we solve for {ind.name.toLowerCase()} businesses in Pakistan</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {ind.problems.map((p) => (
                <div key={p.title} className="bg-red-500/5 border border-red-500/15 rounded-2xl p-6">
                  <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                    </span>
                    {p.title}
                  </h3>
                  <p className="text-gray-400 text-sm leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-20 px-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-3">
              How FlowERP Solves This
            </h2>
            <p className="text-gray-400 text-center mb-12">Purpose-built features for {ind.name.toLowerCase()} businesses</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {ind.features.map((f) => (
                <div key={f.title} className="lp-glass rounded-2xl p-6">
                  <div className="w-8 h-8 rounded-lg bg-green-500/15 flex items-center justify-center mb-3">
                    <Check className="w-4 h-4 text-green-400" />
                  </div>
                  <h3 className="font-semibold text-white mb-2">{f.title}</h3>
                  <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Modules included */}
        <section className="py-16 px-6 bg-white/[0.015]">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-2xl font-extrabold text-white mb-3">Modules Included in {ind.name} Preset</h2>
            <p className="text-gray-400 mb-8">All pre-configured when you select {ind.name} at signup</p>
            <div className="flex flex-wrap justify-center gap-3">
              {ind.modules.map((m) => (
                <span key={m} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-300 text-sm font-medium">
                  <Check className="w-3.5 h-3.5" /> {m}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-20 px-6">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-12">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              {ind.faqs.map((faq) => (
                <div key={faq.q} className="lp-glass rounded-2xl p-6">
                  <h3 className="font-semibold text-white mb-3">{faq.q}</h3>
                  <p className="text-gray-400 text-sm leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-24 px-6">
          <div className="max-w-3xl mx-auto text-center">
            <div className="flex justify-center gap-1 mb-4">
              {[...Array(5)].map((_, i) => <Star key={i} className="w-5 h-5 text-amber-400 fill-amber-400" />)}
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
              Start Your {ind.name} ERP Free Trial
            </h2>
            <p className="text-gray-400 mb-8">
              Set up in 30 minutes. {ind.name} preset auto-configures everything. No credit card required.
            </p>
            <Link href="/register"
              className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-bold text-base shadow-2xl shadow-violet-500/30 transition-all hover:scale-105">
              Start Free 14-Day Trial
              <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-xs text-gray-600 mt-4">PKR 4,999/month after trial · Cancel anytime</p>
          </div>
        </section>

        {/* Other industries */}
        <section className="py-12 px-6 border-t border-white/5">
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-sm text-gray-500 mb-6">Also available for:</p>
            <div className="flex flex-wrap justify-center gap-3">
              {Object.values(INDUSTRY_SEO).filter(i => i.slug !== params.slug).map(i => (
                <Link key={i.slug} href={`/industries/${i.slug}`}
                  className="text-xs px-3 py-1.5 rounded-full border border-white/10 text-gray-400 hover:text-white hover:border-violet-500/30 transition-colors">
                  {i.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
        </div>{/* /content */}
      </div>
    </>
  );
}
