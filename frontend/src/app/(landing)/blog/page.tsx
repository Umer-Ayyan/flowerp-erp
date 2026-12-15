import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_POSTS } from "@/lib/seo-content";
import { ArrowRight, Clock, Tag } from "lucide-react";

export const metadata: Metadata = {
  title: "ERP Software Blog Pakistan | FlowERP Guides & Industry News",
  description: "Expert guides on ERP software for Pakistani businesses. Textile, freight, manufacturing, indenting, restaurant industry ERP tips and comparisons.",
  keywords: ["ERP blog Pakistan", "ERP software guide Pakistan", "business software Pakistan"],
  alternates: { canonical: "https://flowerp.codelabs.space/blog" },
};

export default function BlogPage() {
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
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-3">FlowERP Blog</p>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-white mb-4">ERP Guides for Pakistani Businesses</h1>
            <p className="text-gray-400 text-lg">Industry comparisons, how-to guides, and business software tips for Pakistan</p>
          </div>

          <div className="space-y-6">
            {BLOG_POSTS.map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`}
                className="block bg-white/[0.03] border border-white/10 rounded-2xl p-6 hover:border-violet-500/30 hover:bg-white/[0.05] transition-all group">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-400 font-medium">{post.category}</span>
                  <span className="flex items-center gap-1 text-xs text-gray-500">
                    <Clock className="w-3 h-3" /> {post.readTime}
                  </span>
                  <span className="text-xs text-gray-600">{post.date}</span>
                </div>
                <h2 className="text-lg font-bold text-white group-hover:text-violet-300 transition-colors mb-2">{post.title}</h2>
                <p className="text-gray-400 text-sm leading-relaxed mb-4">{post.excerpt}</p>
                <div className="flex items-center gap-1 text-violet-400 text-sm font-medium">
                  Read Article <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
