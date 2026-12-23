/**
 * Cookie consent for the one optional third party: Travelpayouts Drive, which sets a session cookie
 * and sends page-view beacons as soon as it loads. Everything else the site stores (language, theme,
 * units, the wizard draft, guest trips, the sign-in session) is needed for the site to work and
 * needs no consent. The choice lives in this browser only.
 */
export type ConsentChoice = "accepted" | "declined";

export const CONSENT_KEY = "tripzazu:consent";
/** Fired on window to reopen the banner (footer "cookie settings"). */
export const CONSENT_OPEN_EVENT = "tripzazu:consent-open";

export function readConsent(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "accepted" || v === "declined" ? v : null;
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Private mode with storage blocked: the choice holds for this page only.
  }
}

/** Cookies Drive leaves on our own domain; cleared when consent is withdrawn. */
export const DRIVE_COOKIES = ["am_user_session"];

export function clearDriveCookies(): void {
  for (const name of DRIVE_COOKIES) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    document.cookie = `${name}=; Max-Age=0; path=/; domain=${location.hostname}`;
  }
}
