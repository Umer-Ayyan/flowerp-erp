import type { MetadataRoute } from "next";

const BASE = "https://flowerp.suvora.tech";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages = [
    { url: BASE, priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${BASE}/register`, priority: 0.9, changeFrequency: "monthly" as const },
    { url: `${BASE}/login`, priority: 0.7, changeFrequency: "monthly" as const },
    { url: `${BASE}/privacy`, priority: 0.3, changeFrequency: "yearly" as const },
    { url: `${BASE}/terms`, priority: 0.3, changeFrequency: "yearly" as const },
    { url: `${BASE}/support`, priority: 0.5, changeFrequency: "monthly" as const },
  ];

  // Industry landing pages (future — add as you build them)
  const industries = [
    "textile", "pharmaceutical", "freight-forwarding", "manufacturing",
    "restaurant", "steel", "trading", "real-estate", "rice",
    "paint", "indenting", "retail", "chemical", "automotive",
  ];

  return [
    ...staticPages.map((p) => ({ ...p, lastModified: now })),
    ...industries.map((ind) => ({
      url: `${BASE}/#industries`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
