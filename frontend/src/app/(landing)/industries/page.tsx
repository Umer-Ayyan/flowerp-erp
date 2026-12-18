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

      <div className="relative min-h-screen bg-white text-[#101828] overflow-x-hidden">

        <div className="relative z-10">
          {/* Nav */}
          <nav className="fixed top-0 inset-x-0 z-50 border-b border-gray-200 bg-white/85 backdrop-blur">
            <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="FlowERP" className="h-8 w-auto object-contain" />
              </Link>
              <div className="flex items-center gap-4">
                <Link href="/#pricing" className="text-sm text-gray-400 hover:text-[#101828] transition-colors">Pricing</Link>
                <Link href="/register" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold transition-colors text-white">Free Trial</Link>
              </div>
            </div>
          </nav>

          {/* Hero */}
          <section className="pt-32 pb-12 px-6 text-center">
            <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
              <Layers className="w-4 h-4" /> 18 Industry Presets
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6 max-w-3xl mx-auto">
              ERP Built for <span className="text-[#FF5A00]">Your Industry</span>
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
                      <h2 className="font-bold text-[#101828] text-base group-hover:text-violet-300 transition-colors">{ind.name}</h2>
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
          <section className="py-20 px-6 border-t border-gray-200">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#101828] mb-4">Don&apos;t see your industry?</h2>
              <p className="text-gray-400 mb-8">
                FlowERP adapts to almost any business. Start a free trial and configure it your way — or talk to us.
              </p>
              <Link href="/register"
                className="bg-[#101828] inline-flex items-center gap-2 px-10 py-4 rounded-2xl font-bold text-base shadow-2xl transition-all hover:scale-105 text-white">
                Start Free 14-Day Trial <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
