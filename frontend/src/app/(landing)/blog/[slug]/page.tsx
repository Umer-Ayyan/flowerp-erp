import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_POSTS } from "@/lib/seo-content";
import { ArrowRight, ArrowLeft, Clock } from "lucide-react";

interface Props { params: { slug: string } }

export async function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = BLOG_POSTS.find((p) => p.slug === params.slug);
  if (!post) return {};
  return {
    title: post.metaTitle,
    description: post.metaDesc,
    keywords: post.keywords,
    openGraph: {
      title: post.metaTitle,
      description: post.metaDesc,
      type: "article",
      publishedTime: post.date,
      url: `https://flowerp.codelabs.space/blog/${post.slug}`,
    },
    alternates: { canonical: `https://flowerp.codelabs.space/blog/${post.slug}` },
  };
}

export default function BlogPostPage({ params }: Props) {
  const post = BLOG_POSTS.find((p) => p.slug === params.slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.metaDesc,
    datePublished: post.date,
    author: { "@type": "Organization", name: "FlowERP" },
    publisher: { "@type": "Organization", name: "FlowERP", logo: { "@type": "ImageObject", url: "https://flowerp.codelabs.space/icons/icon-192x192.png" } },
    url: `https://flowerp.codelabs.space/blog/${post.slug}`,
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://flowerp.codelabs.space/blog/${post.slug}` },
  };

  const lines = post.content.trim().split("\n");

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

        <article className="pt-32 pb-24 px-6">
          <div className="max-w-3xl mx-auto">
            <Link href="/blog" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-white transition-colors mb-8">
              <ArrowLeft className="w-4 h-4" /> Back to Blog
            </Link>

            <div className="flex items-center gap-3 mb-6">
              <span className="text-xs px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-400 font-medium">{post.category}</span>
              <span className="flex items-center gap-1 text-xs text-gray-500"><Clock className="w-3 h-3" /> {post.readTime}</span>
              <span className="text-xs text-gray-600">{post.date}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight mb-6">{post.title}</h1>
            <p className="text-gray-400 text-lg leading-relaxed mb-10 pb-10 border-b border-white/10">{post.excerpt}</p>

            {/* Render markdown-like content */}
            <div className="prose prose-invert max-w-none space-y-4">
              {lines.map((line, i) => {
                if (line.startsWith("## ")) return <h2 key={i} className="text-xl font-bold text-white mt-8 mb-3">{line.slice(3)}</h2>;
                if (line.startsWith("### ")) return <h3 key={i} className="text-lg font-semibold text-violet-300 mt-6 mb-2">{line.slice(4)}</h3>;
                if (line.startsWith("- ✅ ")) return <li key={i} className="flex items-start gap-2 text-gray-300 text-sm"><span className="text-green-400 mt-0.5">✅</span><span>{line.slice(5)}</span></li>;
                if (line.startsWith("- ")) return <li key={i} className="flex items-start gap-2 text-gray-300 text-sm"><span className="text-violet-400 mt-1.5">•</span><span>{line.slice(2)}</span></li>;
                if (line.startsWith("**") && line.endsWith("**")) return <p key={i} className="font-semibold text-white">{line.slice(2, -2)}</p>;
                if (line.includes("[Start Free Trial](/register)")) return (
                  <div key={i} className="my-6">
                    <Link href="/register" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 font-semibold text-sm transition-colors">
                      Start Free Trial <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                );
                if (line.trim() === "") return <div key={i} className="h-2" />;
                return <p key={i} className="text-gray-400 text-sm leading-relaxed">{line}</p>;
              })}
            </div>

            {/* CTA */}
            <div className="mt-16 p-8 rounded-2xl border border-violet-500/20 bg-violet-500/5 text-center">
              <h3 className="text-xl font-bold text-white mb-2">Ready to try FlowERP?</h3>
              <p className="text-gray-400 text-sm mb-6">14-day free trial. No credit card. Setup in 30 minutes.</p>
              <Link href="/register"
                className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 font-semibold transition-all hover:scale-105">
                Start Free Trial <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Other posts */}
            <div className="mt-12">
              <p className="text-sm font-semibold text-gray-400 mb-4">More Articles</p>
              <div className="space-y-3">
                {BLOG_POSTS.filter(p => p.slug !== params.slug).slice(0, 3).map(p => (
                  <Link key={p.slug} href={`/blog/${p.slug}`}
                    className="flex items-center justify-between p-4 rounded-xl border border-white/10 hover:border-violet-500/30 transition-colors group">
                    <span className="text-sm text-gray-300 group-hover:text-white transition-colors">{p.title}</span>
                    <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-violet-400 transition-colors flex-shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </article>
      </div>
    </>
  );
}
