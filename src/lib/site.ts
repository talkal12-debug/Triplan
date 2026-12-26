/**
 * Public contact details shown on the privacy policy and the accessibility statement.
 * Israeli accessibility regulations ask the statement to name a contact for accessibility issues.
 */
export const SITE_CONTACT = {
  /** Dedicated site address (not a personal one). Empty would hide the email line. */
  email: "tripzazu.info@gmail.com",
  /** Accessibility contact (רכז/ת נגישות). */
  name: "טל קלדרון",
  nameLatin: "Tal Kalderon",
};

/** Date the privacy policy and accessibility statement were last reviewed (ISO). */
export const LEGAL_UPDATED = "2026-12-26";

/** Public origin of the site, used for the sitemap, robots.txt and absolute links. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://tripzazu.vercel.app").replace(/\/$/, "");

/**
 * Locales offered to search engines. The other ten are machine-translated and
 * not yet reviewed by a native speaker (PLAN.md item 46), so they stay out of
 * the sitemap until they are.
 */
export const INDEXED_LOCALES = ["he", "en"] as const;
