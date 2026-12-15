import type { Metadata } from "next";
import Link from "next/link";
import { Check, X, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "FlowERP vs Gluon ERP Pakistan 2025 — Detailed Comparison",
  description: "FlowERP vs Gluon ERP comparison for Pakistani businesses. Features, pricing, industry support, ease of use. See why FlowERP is the better Gluon ERP alternative.",
  keywords: ["FlowERP vs Gluon ERP", "Gluon ERP alternative Pakistan", "best ERP Pakistan 2025", "Gluon ERP comparison"],
  alternates: { canonical: "https://flowerp.codelabs.space/vs/gluon-erp" },
  openGraph: {
    title: "FlowERP vs Gluon ERP — Which ERP is Better for Pakistan?",
    description: "Complete comparison of FlowERP and Gluon ERP for Pakistani SMEs. Features, pricing, industries, support.",
    url: "https://flowerp.codelabs.space/vs/gluon-erp",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "FlowERP vs Gluon ERP Comparison",
  description: "Detailed comparison of FlowERP and Gluon ERP for Pakistani businesses",
  url: "https://flowerp.codelabs.space/vs/gluon-erp",
  breadcrumb: {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://flowerp.codelabs.space" },
      { "@type": "ListItem", position: 2, name: "FlowERP vs Gluon ERP", item: "https://flowerp.codelabs.space/vs/gluon-erp" },
    ],
  },
};

const ROWS = [
  { feature: "PKR Pricing", flowerp: true, gluon: true },
  { feature: "14-Day Free Trial", flowerp: true, gluon: false },
  { feature: "Cloud-Based (No Installation)", flowerp: true, gluon: true },
  { feature: "Mobile App (PWA)", flowerp: true, gluon: false },
  { feature: "Indenting / Commission Agency Module", flowerp: true, gluon: false },
  { feature: "Rice / Commodity Trading Module", flowerp: true, gluon: false },
  { feature: "Paint & Coatings Module", flowerp: true, gluon: false },
  { feature: "Real Estate Module", flowerp: true, gluon: false },
  { feature: "Pharmaceutical Batch Tracking", flowerp: true, gluon: true },
  { feature: "Multi-Currency (USD/EUR/CNY)", flowerp: true, gluon: true },
  { feature: "Freight Forwarding Module", flowerp: true, gluon: false },
  { feature: "Restaurant / POS Module", flowerp: true, gluon: true },
  { feature: "HR & Payroll (PKR + Daily Wage)", flowerp: true, gluon: true },
  { feature: "Multi-Branch / Multi-Warehouse", flowerp: true, gluon: true },
  { feature: "Barcode Scanning via Mobile Camera", flowerp: true, gluon: false },
  { feature: "Built-in Chat Support", flowerp: true, gluon: false },
  { feature: "Setup in 30 Minutes", flowerp: true, gluon: false },
  { feature: "Open Source", flowerp: false, gluon: false },
];

export default function VsGluonPage() {
  const flowerpWins = ROWS.filter(r => r.flowerp && !r.gluon).length;
  const gluonWins = ROWS.filter(r => r.gluon && !r.flowerp).length;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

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
                ERP Comparison 2025
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-white leading-tight mb-4">
                FlowERP vs Gluon ERP<br />
                <span className="text-violet-400">Which is Better for Pakistan?</span>
              </h1>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto mb-8">
                A detailed, honest comparison of FlowERP and Gluon ERP for Pakistani businesses — features, pricing, industry support, and ease of use.
              </p>
              <div className="flex items-center justify-center gap-6">
                <div className="text-center">
                  <div className="text-3xl font-black text-violet-400">{flowerpWins}</div>
                  <div className="text-xs text-gray-500 mt-1">FlowERP exclusive features</div>
                </div>
                <div className="text-4xl text-gray-700">vs</div>
                <div className="text-center">
                  <div className="text-3xl font-black text-gray-500">{gluonWins}</div>
                  <div className="text-xs text-gray-500 mt-1">Gluon exclusive features</div>
                </div>
              </div>
            </div>

            {/* Pricing */}
            <div className="grid grid-cols-2 gap-6 mb-12">
              <div className="bg-violet-500/10 border-2 border-violet-500/40 rounded-2xl p-6 text-center">
                <div className="text-xs text-violet-400 font-semibold mb-2">FlowERP</div>
                <div className="text-3xl font-black text-white">PKR 4,999</div>
                <div className="text-gray-400 text-sm">/month starting</div>
                <div className="mt-3 text-xs text-green-400 font-medium">✓ 14-day free trial</div>
                <div className="text-xs text-green-400">✓ No credit card</div>
                <div className="text-xs text-green-400">✓ Cancel anytime</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 text-center">
                <div className="text-xs text-gray-400 font-semibold mb-2">Gluon ERP</div>
                <div className="text-3xl font-black text-gray-300">PKR 5,000+</div>
                <div className="text-gray-500 text-sm">/month starting</div>
                <div className="mt-3 text-xs text-gray-500">Demo only</div>
                <div className="text-xs text-gray-500">No self-serve trial</div>
                <div className="text-xs text-gray-500">Contact for pricing</div>
              </div>
            </div>

            {/* Feature Table */}
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden mb-12">
              <div className="grid grid-cols-3 bg-white/5 px-6 py-3 text-xs font-semibold text-gray-400">
                <div>Feature</div>
                <div className="text-center text-violet-400">FlowERP</div>
                <div className="text-center">Gluon ERP</div>
              </div>
              {ROWS.map((row, i) => (
                <div key={i} className={`grid grid-cols-3 px-6 py-3.5 border-t border-white/5 ${row.flowerp && !row.gluon ? "bg-violet-500/5" : ""}`}>
                  <div className="text-sm text-gray-300">{row.feature}</div>
                  <div className="flex justify-center">
                    {row.flowerp
                      ? <span className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center"><Check className="w-3 h-3 text-green-400" /></span>
                      : <span className="w-5 h-5 rounded-full bg-red-500/10 flex items-center justify-center"><X className="w-3 h-3 text-red-500" /></span>}
                  </div>
                  <div className="flex justify-center">
                    {row.gluon
                      ? <span className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center"><Check className="w-3 h-3 text-green-400" /></span>
                      : <span className="w-5 h-5 rounded-full bg-red-500/10 flex items-center justify-center"><X className="w-3 h-3 text-red-500" /></span>}
                  </div>
                </div>
              ))}
            </div>

            {/* Why Switch */}
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8 mb-12">
              <h2 className="text-2xl font-bold text-white mb-6">Why Businesses Switch from Gluon ERP to FlowERP</h2>
              <div className="space-y-4">
                {[
                  { title: "Free trial — no sales call required", desc: "Start your 14-day trial immediately without talking to a salesperson. Gluon ERP requires a demo call before you can see the product." },
                  { title: "More industry-specific modules", desc: "FlowERP includes Indenting, Rice Trading, Paint, Real Estate, and Freight Forwarding modules that Gluon ERP doesn't offer." },
                  { title: "Mobile-first PWA", desc: "FlowERP works on any smartphone as a Progressive Web App. No separate app to install. Check your business from anywhere." },
                  { title: "Setup in 30 minutes", desc: "Industry presets auto-configure your chart of accounts, product categories and workflows. No implementation consultant needed." },
                  { title: "Built-in support chat", desc: "Get help directly inside the app with the built-in chat widget. No external ticketing system." },
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="w-6 h-6 rounded-full bg-violet-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-violet-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{item.title}</div>
                      <div className="text-sm text-gray-400 mt-0.5">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Verdict */}
            <div className="bg-gradient-to-r from-violet-900/30 to-purple-900/30 border border-violet-500/20 rounded-2xl p-8 mb-12 text-center">
              <h2 className="text-2xl font-bold text-white mb-4">Our Verdict</h2>
              <p className="text-gray-300 max-w-2xl mx-auto mb-6">
                For most Pakistani SMEs, FlowERP offers more industry-specific features, a self-serve free trial, and faster setup than Gluon ERP — at a comparable price. If you need Indenting, Rice Trading, Freight Forwarding or Paint modules, FlowERP is the only choice.
              </p>
              <Link href="/register"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold shadow-xl shadow-violet-500/25 transition-all hover:scale-105">
                Try FlowERP Free for 14 Days
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-xs text-gray-600 mt-3">No credit card · No sales call · Cancel anytime</p>
            </div>

            {/* FAQ */}
            <h2 className="text-xl font-bold text-white mb-6">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {[
                { q: "Is FlowERP cheaper than Gluon ERP?", a: "FlowERP starts at PKR 4,999/month which is competitive with Gluon ERP. FlowERP also offers a 14-day free trial with no credit card required, while Gluon ERP requires a demo call before pricing is disclosed." },
                { q: "Can I migrate my data from Gluon ERP to FlowERP?", a: "Yes. FlowERP supports Excel/CSV import for products, customers, suppliers and opening balances. Our support team can assist with migration." },
                { q: "Does FlowERP have all the features Gluon ERP has?", a: "FlowERP covers all core ERP features (inventory, sales, purchases, finance, HR, payroll) that Gluon ERP offers, plus additional modules like Indenting, Rice Trading, Freight Forwarding and Real Estate." },
                { q: "How long does it take to switch from Gluon ERP to FlowERP?", a: "Most businesses complete the switch in 1-2 weeks. Setup takes 30 minutes, data migration 1-3 days, and team training 1 week." },
              ].map((item, i) => (
                <div key={i} className="bg-white/[0.03] border border-white/10 rounded-xl p-5">
                  <div className="text-sm font-semibold text-white mb-2">{item.q}</div>
                  <div className="text-sm text-gray-400">{item.a}</div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>
    </>
  );
}
