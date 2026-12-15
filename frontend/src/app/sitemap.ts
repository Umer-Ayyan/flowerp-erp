import type { MetadataRoute } from "next";
import { INDUSTRY_SEO, BLOG_POSTS, CITY_SEO } from "@/lib/seo-content";
import { MODULE_SEO } from "@/lib/module-content";

const BASE = "https://flowerp.codelabs.space";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages = [
    { url: BASE, priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${BASE}/register`, priority: 0.9, changeFrequency: "monthly" as const },
    { url: `${BASE}/login`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/industries`, priority: 0.85, changeFrequency: "monthly" as const },
    { url: `${BASE}/blog`, priority: 0.8, changeFrequency: "weekly" as const },
    { url: `${BASE}/privacy`, priority: 0.3, changeFrequency: "yearly" as const },
    { url: `${BASE}/terms`, priority: 0.3, changeFrequency: "yearly" as const },
    { url: `${BASE}/support`, priority: 0.5, changeFrequency: "monthly" as const },
    { url: `${BASE}/vs/gluon-erp`, priority: 0.8, changeFrequency: "monthly" as const },
  ];

  const industryPages = Object.keys(INDUSTRY_SEO).map(slug => ({
    url: `${BASE}/industries/${slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const modulePages = Object.keys(MODULE_SEO).map(slug => ({
    url: `${BASE}/modules/${slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const blogPages = BLOG_POSTS.map(post => ({
    url: `${BASE}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  const cityPages = Object.keys(CITY_SEO).map(city => ({
    url: `${BASE}/cities/${city}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...staticPages.map(p => ({ ...p, lastModified: now })),
    ...industryPages,
    ...modulePages,
    ...blogPages,
    ...cityPages,
  ];
}
