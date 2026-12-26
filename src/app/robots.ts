import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Personal and per-user pages that search engines should not crawl. */
const PRIVATE = ["/api/", "/*/trip/", "/*/trips", "/*/profile", "/*/signin", "/*/share/", "/*/join/", "/*/partners/admin", "/*/partners/chat/", "/*/partners/new", "/*/partners/profile"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
