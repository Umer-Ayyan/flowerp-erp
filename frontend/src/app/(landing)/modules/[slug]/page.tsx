import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { MODULE_SEO } from "@/lib/module-content";
import {
  Check, ArrowRight, Star, Zap, Layers,
  ShoppingCart, Package, Truck, CreditCard, Users, BarChart3,
  Monitor, UtensilsCrossed,
} from "lucide-react";

interface Props { params: { slug: string } }

const MODULE_ICON: Record<string, typeof Layers> = {
  sales: ShoppingCart,
  inventory: Package,
  distribution: Truck,
  finance: CreditCard,
  hr: Users,
  reports: BarChart3,
  pos: Monitor,
  "restaurant-pos": UtensilsCrossed,
};

export async function generateStaticParams() {
  return Object.keys(MODULE_SEO).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = MODULE_SEO[params.slug];
  if (!m) return {};
  return {
    title: m.metaTitle,
    description: m.metaDesc,
    keywords: m.keywords,
    openGraph: { title: m.metaTitle, description: m.metaDesc, url: `https://flowerp.codelabs.space/modules/${m.slug}` },
    alternates: { canonical: `https://flowerp.codelabs.space/modules/${m.slug}` },
  };
}

export default function ModulePage({ params }: Props) {
  const m = MODULE_SEO[params.slug];
  if (!m) notFound();

  const Icon = MODULE_ICON[params.slug] ?? Layers;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: m.metaTitle,
    description: m.metaDesc,
    url: `https://flowerp.codelabs.space/modules/${m.slug}`,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://flowerp.codelabs.space" },
        { "@type": "ListItem", position: 2, name: "Modules", item: "https://flowerp.codelabs.space/#modules" },
        { "@type": "ListItem", position: 3, name: m.name, item: `https://flowerp.codelabs.space/modules/${m.slug}` },
      ],
    },
    mainEntity: {
      "@type": "FAQPage",
      mainEntity: m.faqs.map((f) => ({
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
                <Link href="/register" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold transition-colors">Free Trial</Link>
              </div>
            </div>
          </nav>

          {/* Hero */}
          <section className="pt-32 pb-16 px-6">
            <div className="max-w-4xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
                <Icon className="w-4 h-4" /> {m.name} Module
              </div>
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6">{m.heroTitle}</h1>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-10 leading-relaxed">{m.heroDesc}</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/register" className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold text-base shadow-xl shadow-violet-500/25 transition-all hover:scale-105">
                  Start Free Trial <ArrowRight className="w-4 h-4" />
                </Link>
                <p className="text-sm text-gray-500">14-day free trial · No credit card · Setup in 30 minutes</p>
              </div>
            </div>
          </section>

          {/* Capabilities */}
          <section className="py-16 px-6">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-12">
                <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">Capabilities</span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">What {m.name} Does</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {m.capabilities.map((c) => (
                  <div key={c.title} className="lp-glass rounded-2xl p-6">
                    <div className="w-8 h-8 rounded-lg bg-green-500/15 flex items-center justify-center mb-3">
                      <Check className="w-4 h-4 text-green-400" />
                    </div>
                    <h3 className="font-semibold text-white mb-2">{c.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{c.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Workflow */}
          <section className="py-16 px-6 bg-white/[0.015]">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-12">
                <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">How It Works</span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{m.tagline}</h2>
              </div>
              <div className="grid md:grid-cols-4 gap-6">
                {m.workflow.map((w) => (
                  <div key={w.step} className="relative">
                    <div className="text-5xl font-black text-white/[0.05] mb-3 font-mono">{w.step}</div>
                    <div className="absolute top-2 left-0 w-8 h-8 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
                      <span className="text-violet-400 text-xs font-bold">{w.step}</span>
                    </div>
                    <h3 className="font-bold text-white text-base mt-2 mb-2">{w.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{w.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Benefits */}
          <section className="py-16 px-6">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-10">Why Teams Choose It</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {m.benefits.map((b) => (
                  <div key={b} className="flex items-center gap-3 lp-glass rounded-xl p-4">
                    <span className="w-6 h-6 rounded-lg bg-violet-500/15 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-violet-300" />
                    </span>
                    <span className="text-sm text-gray-300 font-medium">{b}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="py-16 px-6 bg-white/[0.015]">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white text-center mb-10">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {m.faqs.map((f) => (
                  <div key={f.q} className="lp-glass rounded-2xl p-6">
                    <h3 className="font-semibold text-white mb-3">{f.q}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{f.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="py-20 px-6">
            <div className="max-w-3xl mx-auto text-center">
              <div className="flex justify-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-5 h-5 text-amber-400 fill-amber-400" />)}
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">Start Using {m.name} Free</h2>
              <p className="text-gray-400 mb-8">Set up in 30 minutes. All modules included. No credit card required.</p>
              <Link href="/register" className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-bold text-base shadow-2xl shadow-violet-500/30 transition-all hover:scale-105">
                Start Free 14-Day Trial <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-xs text-gray-600 mt-4">PKR 4,999/month after trial · Cancel anytime</p>
            </div>
          </section>

          {/* Related industries */}
          <section className="py-12 px-6 border-t border-white/5">
            <div className="max-w-5xl mx-auto text-center">
              <p className="text-sm text-gray-500 mb-6">Popular in these industries:</p>
              <div className="flex flex-wrap justify-center gap-3">
                {m.relatedIndustries.map((i) => (
                  <Link key={i.slug} href={`/industries/${i.slug}`} className="text-xs px-3 py-1.5 rounded-full border border-white/10 text-gray-400 hover:text-white hover:border-violet-500/30 transition-colors">
                    {i.name}
                  </Link>
                ))}
                <Link href="/#modules" className="text-xs px-3 py-1.5 rounded-full border border-violet-500/30 text-violet-300 hover:text-white transition-colors">
                  All Modules →
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
