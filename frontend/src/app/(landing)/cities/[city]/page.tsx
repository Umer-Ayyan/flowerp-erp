import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { CITY_SEO, INDUSTRY_SEO } from "@/lib/seo-content";
import { ArrowRight, Check } from "lucide-react";

interface Props { params: { city: string } }

export async function generateStaticParams() {
  return Object.keys(CITY_SEO).map((city) => ({ city }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = CITY_SEO[params.city];
  if (!city) return {};
  return {
    title: `ERP Software ${city.name} Pakistan | Best Business Software ${city.name} | FlowERP`,
    description: city.desc,
    keywords: [`ERP software ${city.name}`, `business software ${city.name} Pakistan`, `ERP ${city.name}`, `cloud ERP ${city.name}`],
    alternates: { canonical: `https://flowerp.codelabs.space/cities/${params.city}` },
  };
}

export default function CityPage({ params }: Props) {
  const city = CITY_SEO[params.city];
  if (!city) notFound();

  const industries = city.industries.map(slug => INDUSTRY_SEO[slug]).filter(Boolean);

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <nav className="fixed top-0 inset-x-0 z-50 border-b border-white/5 bg-[#0a0a0f]/90 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg,#7c3aed,#f97316)" }}>
              <span className="text-white text-xs font-bold">F</span>
            </div>
            <span className="font-bold text-white">FlowERP</span>
          </Link>
          <Link href="/register" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold transition-colors">
            Free Trial
          </Link>
        </div>
      </nav>

      <div className="pt-32 pb-24 px-6">
        <div className="max-w-4xl mx-auto">
          {/* Hero */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/25 text-violet-300 text-xs font-semibold px-4 py-2 rounded-full mb-6">
              📍 {city.name}, Pakistan
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-white leading-tight mb-4">{city.headline}</h1>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-8">{city.desc}</p>
            <Link href="/register"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold text-base shadow-xl shadow-violet-500/25 transition-all hover:scale-105">
              Start Free Trial for Your {city.name} Business
              <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-xs text-gray-600 mt-3">14-day free · No credit card · Setup in 30 minutes</p>
          </div>

          {/* Industries */}
          <h2 className="text-2xl font-bold text-white mb-6">ERP Solutions for {city.name} Industries</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
            {industries.map(ind => (
              <Link key={ind.slug} href={`/industries/${ind.slug}`}
                className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 hover:border-violet-500/30 transition-all group">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">{ind.icon}</span>
                  <h3 className="font-semibold text-white group-hover:text-violet-300 transition-colors">{ind.name}</h3>
                </div>
                <p className="text-gray-400 text-sm leading-relaxed mb-4">{ind.heroDesc.substring(0, 120)}...</p>
                <div className="flex flex-wrap gap-2">
                  {ind.modules.slice(0, 4).map(m => (
                    <span key={m} className="text-xs px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400">{m}</span>
                  ))}
                </div>
              </Link>
            ))}
          </div>

          {/* Why FlowERP */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8 mb-10">
            <h2 className="text-xl font-bold text-white mb-6">Why {city.name} Businesses Choose FlowERP</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                "No server needed — 100% cloud",
                "PKR pricing — affordable for SMEs",
                "Industry preset — ready in 30 minutes",
                "14-day free trial — no credit card",
                "Mobile app (PWA) — works on any phone",
                "Local support in Pakistan",
              ].map(point => (
                <div key={point} className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 text-green-400" />
                  </div>
                  <span className="text-sm text-gray-300">{point}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Other cities */}
          <p className="text-center text-sm text-gray-500 mb-4">FlowERP also available in:</p>
          <div className="flex flex-wrap justify-center gap-3">
            {Object.entries(CITY_SEO).filter(([k]) => k !== params.city).map(([k, c]) => (
              <Link key={k} href={`/cities/${k}`}
                className="text-sm px-4 py-2 rounded-xl border border-white/10 text-gray-400 hover:text-white hover:border-violet-500/30 transition-colors">
                📍 {c.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
