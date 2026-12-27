import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getWorldCities, getWorldCity } from "./world";
import { getSeedCities } from "./pois";
import { countryName, getCountry } from "./countries";
import type { WikiImage } from "@/lib/images";
import type { Locale } from "@/lib/i18n/locales";

/**
 * The destinations the home page shows off: chosen by eye for their Wikipedia lead photo
 * (Cappadocia's balloons, Amboseli's elephants under Kilimanjaro). Each one opens the wizard
 * with that place already picked (/plan/destination?to=TR:cappadocia).
 */
export const heroPicks = [
  ["TR", "cappadocia"],
  ["SI", "bled"],
  ["IT", "cinque-terre"],
  ["KE", "amboseli"],
  ["JP", "kyoto"],
  ["MA", "chefchaouen"],
] as const;

/** The famous ones: what most people search for first. */
export const popularPicks = [
  ["FR", "paris"],
  ["GB", "london"],
  ["ES", "barcelona"],
  ["US", "new-york"],
  ["NL", "amsterdam"],
] as const;

/** Lesser-known, worth discovering: so it is clear the catalogue goes well beyond the classics. */
export const offbeatPicks = [
  ["ME", "kotor"],
  ["GE", "tbilisi"],
  ["VN", "hoi-an"],
  ["KE", "maasai-mara"],
] as const;

export type Showcase = { code: string; slug: string; name: string; country: string; image: WikiImage; href: string };

/** "קראבי (מחוז)" reads as a footnote on a photo: keep the name, drop the qualifier. */
function cleanName(name: string): string {
  return name.replace(/^\/+/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export function showcase(picks: readonly (readonly [string, string])[], locale: Locale): Showcase[] {
  return picks.flatMap(([code, slug]) => {
    const city = getWorldCity(code, slug);
    const country = getCountry(code);
    if (!city?.image || !country) return [];
    return [
      {
        code,
        slug,
        name: cleanName(city.names[locale] ?? city.names.en),
        country: countryName(country, locale),
        image: city.image,
        href: `/plan/destination?to=${code}:${slug}`,
      },
    ];
  });
}

let counts: { countries: number; places: number } | undefined;

/** How big the catalogue is, rounded down to a tidy "90+" / "380+" for the home page. */
export function catalogueCounts(): { countries: number; places: number } {
  if (counts) return counts;
  const dirs = ["world", "parks"].map((d) => join(process.cwd(), "data", d));
  const codes = new Set<string>();
  let places = 0;
  for (const dir of dirs) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      codes.add(file.slice(0, 2));
      const data = JSON.parse(readFileSync(join(dir, file), "utf8")) as { cities?: unknown[] };
      places += data.cities?.length ?? 0;
    }
  }
  const floor10 = (n: number) => Math.floor(n / 10) * 10;
  counts = { countries: floor10(codes.size), places: floor10(places) };
  return counts;
}

/**
 * The photo that stands for a country in a link preview: the given city if it has one, else a home-page
 * pick of that country (New York for the US), else the capital, else the first demo city (listed by
 * importance), else any city with a photo (world cities are stored A-Z, so that one is arbitrary).
 */
export function countryPhoto(code: string, citySlug?: string): WikiImage | null {
  const withImage = [...getSeedCities(code), ...getWorldCities(code)].filter((city) => city.image);
  const pick = [...popularPicks, ...heroPicks, ...offbeatPicks].find(([c]) => c === code)?.[1];
  const capital = getCountry(code)?.capital;
  const city =
    (citySlug ? withImage.find((c) => c.slug === citySlug) : undefined) ??
    withImage.find((c) => c.slug === pick) ??
    withImage.find((c) => c.names.en === capital) ??
    withImage[0];
  return city?.image ?? null;
}
