import type { MetadataRoute } from "next";
import { countries } from "@/lib/data/countries";
import { INDEXED_LOCALES, LEGAL_UPDATED, SITE_URL } from "@/lib/site";

/** Public pages worth finding in search. Personal pages (trips, profile, sign-in, shares) are left out. */
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/plan/destination", priority: 0.9, changeFrequency: "monthly" },
  { path: "/gallery", priority: 0.9, changeFrequency: "weekly" },
  { path: "/know-before", priority: 0.7, changeFrequency: "monthly" },
  { path: "/partners", priority: 0.7, changeFrequency: "weekly" },
  { path: "/partners/safety", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/accessibility", priority: 0.2, changeFrequency: "yearly" },
  { path: "/disclosure", priority: 0.2, changeFrequency: "yearly" },
];

function entry(path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]) {
  return INDEXED_LOCALES.map((locale) => ({
    url: `${SITE_URL}/${locale}${path}`,
    lastModified: LEGAL_UPDATED,
    changeFrequency,
    priority,
    alternates: {
      languages: Object.fromEntries(INDEXED_LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])),
    },
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...PAGES.flatMap((p) => entry(p.path, p.priority, p.changeFrequency)),
    ...countries.flatMap((c) => entry(`/know-before/${c.code.toLowerCase()}`, 0.5, "monthly")),
  ];
}
