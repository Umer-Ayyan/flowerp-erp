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
          <section className="pt-32 pb-16 px-6">
            <div className="max-w-4xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
                <Icon className="w-4 h-4" /> {m.name} Module
              </div>
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-tight mb-6">{m.heroTitle}</h1>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-10 leading-relaxed">{m.heroDesc}</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/register" className="bg-[#101828] flex items-center gap-2 px-8 py-4 rounded-2xl font-semibold text-base shadow-xl transition-all hover:scale-105 text-white">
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
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#101828]">What {m.name} Does</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {m.capabilities.map((c) => (
                  <div key={c.title} className="lp-glass rounded-2xl p-6">
                    <div className="w-8 h-8 rounded-lg bg-green-500/15 flex items-center justify-center mb-3">
                      <Check className="w-4 h-4 text-green-400" />
                    </div>
                    <h3 className="font-semibold text-[#101828] mb-2">{c.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{c.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Workflow */}
          <section className="py-16 px-6 bg-gray-50">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-12">
                <span className="text-xs font-bold text-violet-400 uppercase tracking-widest mb-3 block">How It Works</span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#101828]">{m.tagline}</h2>
              </div>
              <div className="grid md:grid-cols-4 gap-6">
                {m.workflow.map((w) => (
                  <div key={w.step} className="relative">
                    <div className="text-5xl font-black text-[#101828]/[0.05] mb-3 font-mono">{w.step}</div>
                    <div className="absolute top-2 left-0 w-8 h-8 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
                      <span className="text-violet-400 text-xs font-bold">{w.step}</span>
                    </div>
                    <h3 className="font-bold text-[#101828] text-base mt-2 mb-2">{w.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{w.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Benefits */}
          <section className="py-16 px-6">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#101828] text-center mb-10">Why Teams Choose It</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {m.benefits.map((b) => (
                  <div key={b} className="flex items-center gap-3 lp-glass rounded-xl p-4">
                    <span className="w-6 h-6 rounded-lg bg-violet-500/15 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-violet-300" />
                    </span>
                    <span className="text-sm text-gray-600 font-medium">{b}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="py-16 px-6 bg-gray-50">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#101828] text-center mb-10">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {m.faqs.map((f) => (
                  <div key={f.q} className="lp-glass rounded-2xl p-6">
                    <h3 className="font-semibold text-[#101828] mb-3">{f.q}</h3>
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
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#101828] mb-4">Start Using {m.name} Free</h2>
              <p className="text-gray-400 mb-8">Set up in 30 minutes. All modules included. No credit card required.</p>
              <Link href="/register" className="bg-[#101828] inline-flex items-center gap-2 px-10 py-4 rounded-2xl font-bold text-base shadow-2xl transition-all hover:scale-105 text-white">
                Start Free 14-Day Trial <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-xs text-gray-600 mt-4">PKR 4,999/month after trial · Cancel anytime</p>
            </div>
          </section>

          {/* Related industries */}
          <section className="py-12 px-6 border-t border-gray-200">
            <div className="max-w-5xl mx-auto text-center">
              <p className="text-sm text-gray-500 mb-6">Popular in these industries:</p>
              <div className="flex flex-wrap justify-center gap-3">
                {m.relatedIndustries.map((i) => (
                  <Link key={i.slug} href={`/industries/${i.slug}`} className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-400 hover:text-[#101828] hover:border-violet-500/30 transition-colors">
                    {i.name}
                  </Link>
                ))}
                <Link href="/#modules" className="text-xs px-3 py-1.5 rounded-full border border-violet-500/30 text-violet-300 hover:text-[#101828] transition-colors">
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
