/**
 * Link previews need their photo on our own domain: Wikimedia answers Facebook's crawler
 * (facebookexternalhit) with 403, so /og-photo fetches the Commons thumbnail itself and passes it on.
 * Only Wikimedia image paths are accepted, so the route cannot be used to fetch anything else.
 */
const HOSTS = new Set(["thumb.wikimedia.org", "upload.wikimedia.org"]);

/** The Wikimedia URL behind an /og-photo?u= value, or null when it is not a Wikimedia image. */
export function wikimediaSource(u: string | null): URL | null {
  if (!u) return null;
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !HOSTS.has(url.host) || !url.pathname.startsWith("/wikipedia/") || url.search || url.hash) return null;
  if (!/\.(jpe?g|png|webp)$/i.test(url.pathname)) return null;
  return url;
}

/** Our URL for a preview photo (relative: metadataBase makes it absolute). */
export function ogPhotoPath(wikiUrl: string): string {
  return `/og-photo?u=${encodeURIComponent(wikiUrl)}`;
}
