"use client";

import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { redactUrl } from "@/lib/analytics-redact";

/** Page-view counts (Vercel Web Analytics: no cookies, visitors counted by a hash that resets daily). */
export function Analytics() {
  return <VercelAnalytics beforeSend={(event) => ({ ...event, url: redactUrl(event.url) })} />;
}
