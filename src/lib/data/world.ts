import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { placeCategories, placeSeedSchema, placeTags, poisFileSchema, type CitySeed, type PlaceSeed, type PoisFile } from "./schemas";
import { dropDuplicatePlaces, dropUnwantedPlaces, limitPlainMarkets } from "@/lib/providers/pois/osm-core";

/**
 * The prebuilt world catalogue (data/world/{cc}.json): for a few hundred
 * tourist cities outside the hand-curated demo countries, attractions were
 * fetched once from OpenStreetMap, ranked with Wikidata, described with
 * Wikipedia, and committed (scripts/build-world.ts). At plan time they are read
 * from disk, which is what makes a plan for Paris as fast as one for Lisbon.
 * One file per country, loaded lazily and kept in memory for the process.
 */
const worldDir = join(process.cwd(), "data", "world");

const cache = new Map<string, PoisFile | null>();
const heDir = join(process.cwd(), "data", "world-he");

/**
 * Hebrew written by Claude at dev time (scripts/world/he-todo.mts, he-apply.mts): names for places
 * with no Hebrew name in OSM or Wikidata, and translations of the English Wikipedia lead for the top
 * places of each city, marked translatedFrom "en". Kept apart from data/world so a rebuild keeps them.
 * Descriptions found to be about something else (the architect of a bridge) are dropped in every language.
 */
function withHebrew(code: string, places: PlaceSeed[], cities: CitySeed[]): PlaceSeed[] {
  const file = join(heDir, `${code.toLowerCase()}.json`);
  if (!existsSync(file)) return places;
  const he = JSON.parse(readFileSync(file, "utf8")) as { names?: Record<string, string>; summaries?: Record<string, string>; wrongSummaries?: string[] };
  const wrong = new Set(he.wrongSummaries ?? []);
  // OSM sometimes tags an attraction with its city's Hebrew name (Doha's Museum of Islamic Art as "דוחה"):
  // a written name replaces that.
  const cityHe = new Map(cities.map((c) => [c.slug, c.names.he]));
  return places.map((p) => {
    if (wrong.has(p.id)) p = { ...p, summary: undefined };
    const name = !p.names.he || p.names.he === cityHe.get(p.city) ? he.names?.[p.id] : undefined;
    const text = !p.summary?.he && p.summary?.en ? he.summaries?.[p.id] : undefined;
    if (!name && !text) return p;
    return {
      ...p,
      names: name ? { ...p.names, he: name } : p.names,
      summary: text ? { ...p.summary, he: { text, url: p.summary!.en.url, translatedFrom: "en", image: p.summary!.en.image } } : p.summary,
    };
  });
}

function load(countryCode: string): PoisFile | null {
  const code = countryCode.toUpperCase();
  if (cache.has(code)) return cache.get(code)!;
  const file = join(worldDir, `${code.toLowerCase()}.json`);
  let data: PoisFile | null = null;
  if (existsSync(file)) {
    const parsed = poisFileSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    // Files built before the duplicate and market rules still carry twins and stray markets; drop them on load.
    data = parsed.success ? { ...parsed.data, places: withHebrew(code, limitPlainMarkets(dropDuplicatePlaces(dropUnwantedPlaces(parsed.data.places))), parsed.data.cities) } : null;
  }
  const parks = loadParks(code);
  if (parks) {
    data = data
      ? { ...data, cities: [...data.cities, ...parks.cities.filter((p) => !data!.cities.some((c) => c.slug === p.slug))], places: [...data.places, ...parks.places] }
      : parks;
  }
  if (data) data = { ...data, places: withCurated(code, data.places).map(eveningMarket) };
  cache.set(code, data);
  return data;
}

/** Day trips to a place the traveller sleeps in anyway (the Phi Phi boat from Phuket on a trip that stays on Phi Phi). */
export function withoutTripsToStays(places: PlaceSeed[], cities: { slug: string }[]): PlaceSeed[] {
  const staying = new Set(cities.map((c) => c.slug));
  return places.filter((p) => !p.tripTo || !staying.has(p.tripTo));
}

/** A night market with no hours in OSM opens at dusk, not at nine in the morning. */
const NIGHT_MARKET = /night market|walking street|night bazaar|שוק הלילה/i;
function eveningMarket(p: PlaceSeed): PlaceSeed {
  if (p.openingHours || p.category !== "market") return p;
  return NIGHT_MARKET.test(`${p.names.en} ${p.names.he ?? ""}`) ? { ...p, openingHours: "Mo-Su 17:00-23:00" } : p;
}

/**
 * Islands and beach areas written by hand (scripts/world/islands.mts): Hebrew names, descriptions and rank
 * for the OSM places people come for, entries that are not sights hidden, and what OSM lacks (waterfalls,
 * boat trips). Matched by city and English name, so a catalogue rebuild keeps them.
 */
const curatedDir = join(process.cwd(), "data", "curated");
const curatedSchema = z.object({
  boosts: z.array(
    z.object({
      city: z.string(),
      match: z.string(),
      en: z.string().optional(),
      he: z.string(),
      about: z.object({ en: z.string(), he: z.string() }).optional(),
      iconicity: z.number().min(0).max(1).optional(),
      category: z.enum(placeCategories).optional(),
      tags: z.array(z.enum(placeTags)).optional(),
      minutes: z.number().int().optional(),
    }),
  ),
  hide: z.array(z.object({ city: z.string(), match: z.string() })),
  places: z.array(placeSeedSchema),
});
function withCurated(code: string, places: PlaceSeed[]): PlaceSeed[] {
  const file = join(curatedDir, `${code.toLowerCase()}.json`);
  if (!existsSync(file)) return places;
  const parsed = curatedSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) return places;
  const { boosts, hide, places: added } = parsed.data;
  const key = (city: string, en: string) => `${city}|${en}`;
  const hidden = new Set(hide.map((h) => key(h.city, h.match)));
  const boostOf = new Map(boosts.map((b) => [key(b.city, b.match), b]));
  const boosted = new Set<string>();
  const out = places
    .filter((p) => !hidden.has(key(p.city, p.names.en)))
    .filter((p) => {
      // The same beach twice in OSM (two "Choeng Mon Beach"): the boost goes to the first, the twin is dropped.
      const k = key(p.city, p.names.en);
      if (!boostOf.has(k)) return true;
      if (boosted.has(k)) return false;
      boosted.add(k);
      return true;
    })
    .map((p) => {
      const b = boostOf.get(key(p.city, p.names.en));
      if (!b) return p;
      return {
        ...p,
        names: { ...p.names, en: b.en ?? p.names.en, he: b.he },
        iconicity: b.iconicity ?? p.iconicity,
        category: b.category ?? p.category,
        tags: b.tags ?? p.tags,
        visitMinutes: b.minutes ?? p.visitMinutes,
        summary: b.about ? { ...p.summary, en: { text: b.about.en, url: null }, he: { text: b.about.he, url: null } } : p.summary,
      };
    });
  return [...out, ...added.filter((a) => !out.some((p) => p.id === a.id))];
}

/**
 * Safari parks written by hand (scripts/world/parks.mts): Maasai Mara, Serengeti, Kruger and the like.
 * Kept apart from data/world so a catalogue rebuild keeps them; they join the country's cities on load.
 */
const parksDir = join(process.cwd(), "data", "parks");
function loadParks(code: string): PoisFile | null {
  const file = join(parksDir, `${code.toLowerCase()}.json`);
  if (!existsSync(file)) return null;
  const parsed = poisFileSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  return parsed.success ? parsed.data : null;
}

export function worldCountryCodes(): string[] {
  if (!existsSync(worldDir)) return [];
  return readdirSync(worldDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", "").toUpperCase());
}

export function hasWorldCountry(countryCode: string): boolean {
  return load(countryCode) !== null;
}

export function getWorldCities(countryCode: string): CitySeed[] {
  return load(countryCode)?.cities ?? [];
}

export function getWorldCity(countryCode: string, slug: string): CitySeed | undefined {
  return getWorldCities(countryCode).find((c) => c.slug === slug);
}

export function getWorldPlaces(countryCode: string, slug?: string): PlaceSeed[] {
  const places = load(countryCode)?.places ?? [];
  return slug ? places.filter((p) => p.city === slug) : places;
}
