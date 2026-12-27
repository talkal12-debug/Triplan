/**
 * Share, invite, trip and chat links carry private tokens or ids: those path parts are blanked
 * before a page view goes to Vercel Web Analytics.
 */
const PRIVATE_PATH = /\/(share|join|trip|partners\/chat|partners\/post)\/[^/?#]+/;

export function redactUrl(url: string): string {
  return url.replace(PRIVATE_PATH, "/$1/[id]");
}
