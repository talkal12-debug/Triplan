import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { guideFileSchema, type GuideFile, type GuideVenue } from "./guide-schema";
import { distanceMeters, type Venue } from "@/lib/nearby/schema";

/**
 * Wikivoyage's restaurant and bar picks per city (data/eat/{cc}.json, built by
 * scripts/world/eat.mts). These are recommendations written by travellers, unlike
 * the OpenStreetMap venues, which only say that a place exists.
 */
const cache = new Map<string, GuideFile | null>();

function load(countryCode: string): GuideFile | null {
  const cc = countryCode.toLowerCase();
  if (cache.has(cc)) return cache.get(cc)!;
  const path = join(process.cwd(), "data", "eat", `${cc}.json`);
  let file: GuideFile | null = null;
  if (existsSync(path)) {
    const parsed = guideFileSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    file = parsed.success ? parsed.data : null;
  }
  cache.set(cc, file);
  return file;
}

/** Listings whose own description warns against them ("do not expect anything decent", "overpriced"). */
const WARNING = /do not expect|don'?t expect|avoid|overpriced|over-priced|not recommended|disappointing|mediocre|terrible|awful|dirty|rude|rip[- ]?off|tourist trap|closed (down|permanently)|permanently closed|no longer/i;

export function guideFor(countryCode: string, citySlug: string): { page: string; venues: GuideVenue[] } | null {
  const city = load(countryCode)?.cities[citySlug];
  if (!city) return null;
  return { page: city.page, venues: city.venues.filter((v) => !WARNING.test(v.note ?? "")) };
}

export function guideVenue(v: GuideVenue, from: { lat: number; lng: number }, index: number): Venue {
  return {
    id: `wv:${index}:${v.name}`,
    name: v.name,
    kind: v.kind,
    cuisine: null,
    lat: v.lat,
    lng: v.lng,
    distanceM: distanceMeters(from, v),
    openingHours: v.hours,
    // Wikivoyage flags links it found broken ("http://x.pl {{dead link|December 2020}}"): no link then.
    website: v.website && /^https?:\/\/[^\s{}<>"]+$/.test(v.website) ? v.website : null,
    wikidata: v.wikidata,
    hints: v.kind === "music" ? ["live_music"] : [],
    source: "wikivoyage",
    note: v.note,
    price: v.price,
    band: v.band,
    page: v.page,
  };
}

/** Same place from two sources ("The Carnivore" and "Carnivore Restaurant" 30 m apart). */
export function samePlace(a: { name: string; lat: number; lng: number }, b: { name: string; lat: number; lng: number }): boolean {
  const d = distanceMeters(a, b);
  if (d > 3000) return false;
  const words = (s: string) => new Set(s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !["the", "restaurant", "bar", "cafe", "café", "and", "lounge", "club"].includes(w)));
  const x = words(a.name);
  const y = words(b.name);
  if (x.size === 0 || y.size === 0) return false;
  // Two branches of one chain a street apart count as one suggestion; elsewhere one shared word is enough.
  const same = [...x].every((w) => y.has(w)) || [...y].every((w) => x.has(w));
  return same || (d <= 150 && [...x].some((w) => y.has(w)));
}
