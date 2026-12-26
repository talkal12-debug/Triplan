import { HIDE_AFTER_REPORTS, MIN_AGE, type Gender, type PostKind, type Wants } from "./schema";

/**
 * The partner board's rules, kept pure so they can be tested without a database.
 */

/** Age this year (birth year only is stored, so this can be one year high for a few months). */
export function ageFrom(birthYear: number, today = new Date()): number {
  return today.getUTCFullYear() - birthYear;
}

/** Adults only. With only the birth year known, someone turning 18 this year waits until next January. */
export function isAdult(birthYear: number, today = new Date()): boolean {
  return ageFrom(birthYear, today) - 1 >= MIN_AGE;
}

/** Whether a viewer is someone the author asked for (gender and age). The author always sees their own post. */
export function fitsWants(viewer: { gender: Gender; birthYear: number }, wants: Wants, today = new Date()): boolean {
  if (wants.genders.length > 0 && !wants.genders.includes(viewer.gender)) return false;
  const age = ageFrom(viewer.birthYear, today);
  if (wants.ageMin !== null && age < wants.ageMin) return false;
  if (wants.ageMax !== null && age > wants.ageMax) return false;
  return true;
}

/** Inclusive date ranges ("YYYY-MM-DD") that share at least one day. */
export function overlaps(a: { start: string; end: string }, b: { start: string; end: string }): boolean {
  return a.start <= b.end && b.start <= a.end;
}

export function overlapDays(a: { start: string; end: string }, b: { start: string; end: string }): number {
  if (!overlaps(a, b)) return 0;
  const start = a.start > b.start ? a.start : b.start;
  const end = a.end < b.end ? a.end : b.end;
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
}

export type TripStop = { countryCode: string; citySlug: string; start: string; end: string };

/**
 * How well a post fits one of the viewer's trips: 0 = not at all. Same country and overlapping dates
 * are required; the same city counts more, and more shared days more again. A post for the whole
 * country (no city) fits any stop in it.
 */
export function matchScore(post: { countryCode: string; citySlug: string | null; start: string; end: string }, stops: TripStop[]): number {
  let best = 0;
  for (const s of stops) {
    if (s.countryCode !== post.countryCode) continue;
    const days = overlapDays(post, s);
    if (days === 0) continue;
    const sameCity = post.citySlug === null || post.citySlug === s.citySlug;
    if (!sameCity) {
      best = Math.max(best, 1);
      continue;
    }
    best = Math.max(best, 10 + Math.min(days, 14));
  }
  return best;
}

/** Hide once enough different travellers reported it (one person reporting twice counts once). */
export function shouldHide(reporterIds: string[]): boolean {
  return new Set(reporterIds).size >= HIDE_AFTER_REPORTS;
}

/** One-day kinds: an evening or a Shabbat meal is a single date. */
export function isOneDay(kind: PostKind): boolean {
  return kind === "meetup" || kind === "shabbat";
}

/** A post is shown until its last day has passed. */
export function isCurrent(endDate: string, today = new Date()): boolean {
  return endDate >= today.toISOString().slice(0, 10);
}
