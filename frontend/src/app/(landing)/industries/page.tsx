import type { Metadata } from "next";
import Link from "next/link";
import { INDUSTRY_SEO } from "@/lib/seo-content";
import {
  Zap, ArrowRight, Layers,
  Shirt, Ship, Pill, Factory, UtensilsCrossed, Handshake, Wheat,
  Store, Building2, FlaskConical, Car, ShoppingBag, HeartPulse,
  Monitor, GraduationCap,
} from "lucide-react";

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

export const metadata: Metadata = {
  title: "ERP Software by Industry — 18 Industry Presets | FlowERP",
  description:
    "FlowERP ships with 18 industry presets — textile, pharma, freight, manufacturing, restaurant, retail and more. Modules and workflows auto-configure at signup. Free trial.",
  keywords: [
    "industry ERP Pakistan",
    "ERP by industry",
    "textile ERP Pakistan",
    "freight ERP Pakistan",
    "manufacturing ERP Pakistan",
    "restaurant POS Pakistan",
  ],
  alternates: { canonical: "https://flowerp.codelabs.space/industries" },
  openGraph: {
    title: "ERP Software by Industry — 18 Industry Presets",
    description: "Purpose-built ERP presets for 18 industries. Your modules and workflows auto-configure at signup.",
    url: "https://flowerp.codelabs.space/industries",
  },
};

export default function IndustriesIndexPage() {
  const industries = Object.values(INDUSTRY_SEO);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "FlowERP Industry Solutions",
    itemListElement: industries.map((ind, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${ind.name} ERP`,
      url: `https://flowerp.codelabs.space/industries/${ind.slug}`,
    })),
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
                <Link href="/register" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold transition-colors">Free Trial</Link>
              </div>
            </div>
          </nav>

          {/* Hero */}
          <section className="pt-32 pb-12 px-6 text-center">
            <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
              <Layers className="w-4 h-4" /> 18 Industry Presets
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6 max-w-3xl mx-auto">
              ERP Built for <span className="bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent">Your Industry</span>
            </h1>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto leading-relaxed">
              Pick your industry at signup and FlowERP auto-configures the right modules,
              workflows and reports. No consultants, no months of setup.
            </p>
          </section>

          {/* Grid */}
          <section className="pb-16 px-6">
            <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {industries.map((ind) => {
                const Icon = INDUSTRY_ICON[ind.slug] ?? Layers;
                return (
                  <Link key={ind.slug} href={`/industries/${ind.slug}`}
                    className="lp-glass rounded-2xl p-6 group block">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-violet-300" />
                      </span>
                      <h2 className="font-bold text-white text-base group-hover:text-violet-300 transition-colors">{ind.name}</h2>
                    </div>
                    <p className="text-gray-400 text-sm leading-relaxed line-clamp-2">{ind.heroDesc}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400 opacity-0 group-hover:opacity-100 transition-opacity">
                      View solution <ArrowRight className="w-3 h-3" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* CTA */}
          <section className="py-20 px-6 border-t border-white/5">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Don&apos;t see your industry?</h2>
              <p className="text-gray-400 mb-8">
                FlowERP adapts to almost any business. Start a free trial and configure it your way — or talk to us.
              </p>
              <Link href="/register"
                className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-bold text-base shadow-2xl shadow-violet-500/30 transition-all hover:scale-105">
                Start Free 14-Day Trial <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
