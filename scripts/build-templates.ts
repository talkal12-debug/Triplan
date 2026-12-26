/**
 * Builds the gallery templates by calling the running app's planner
 * (POST /api/plan) and writing the result to data/templates/<id>.json.
 *
 * Usage: npm run dev   (in another terminal)
 *        npm run data:templates
 * Each template is a full plan snapshot, so the gallery works offline and
 * without a database. Rebuild after changing the seed data or the engine.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defaultTripPreferences, type TripPreferences } from "../src/lib/planner/types";
import { templateSchema } from "../src/lib/templates/schema";

const base = process.env.TRIPLAN_URL ?? "http://localhost:3000";
const outDir = join(process.cwd(), "data", "templates");

type Spec = { id: string; patch: (p: TripPreferences) => TripPreferences };

const start = "2026-05-04"; // a Monday in spring; copies are moved to the traveller's own dates

const specs: Spec[] = [
  {
    id: "lisbon-family-5",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "PT", cities: ["lisbon", "sintra"] }],
      dates: { ...p.dates, start, days: 5 },
      party: { adults: 2, childrenAges: [6, 9], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["kids", "beaches", "history", "food"],
      transport: { walk: 2, bike: 0, car: 0, transit: 3, tours: 1 },
      hotel: { ...p.hotel, type: "apartment", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "rome-first-time-4",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "IT", cities: ["rome"] }],
      dates: { ...p.dates, start, days: 4 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      visitNumber: 1,
      effort: "high",
      interests: ["history", "food", "museums", "photography"],
      transport: { walk: 3, bike: 0, car: 0, transit: 2, tours: 1 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "3star", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "tokyo-week-7",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "JP", cities: ["tokyo", "kamakura-hakone"] }],
      dates: { ...p.dates, start, days: 7 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["city", "food", "shopping", "history", "nature"],
      transport: { walk: 2, bike: 0, car: 0, transit: 3, tours: 0 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "station", baseMode: "single" },
    }),
  },
  {
    id: "milan-weekend-3",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "IT", cities: ["milan"] }],
      dates: { ...p.dates, start, days: 3 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["museums", "shopping", "food", "photography", "city"],
      transport: { walk: 3, bike: 0, car: 0, transit: 3, tours: 0 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "lisbon-beach-7",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "PT", cities: ["lisbon"] }],
      dates: { ...p.dates, start, days: 7 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      tripStyle: "relax",
      effort: "low",
      interests: ["beaches", "food", "nightlife", "city"],
      evening: "nightlife",
      transport: { walk: 2, bike: 0, car: 0, transit: 3, tours: 1 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "beach", baseMode: "single" },
    }),
  },
  {
    id: "porto-lisbon-relaxed-6",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "PT", cities: ["porto", "lisbon"] }],
      dates: { ...p.dates, start, days: 6 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 2 },
      effort: "low",
      accessibility: ["stairs"],
      interests: ["wine", "food", "history", "city"],
      transport: { walk: 1, bike: 0, car: 0, transit: 2, tours: 3 },
      budget: { ...p.budget, level: "luxury" },
      hotel: { ...p.hotel, type: "boutique", locationPref: "center", baseMode: "multi" },
    }),
  },
  {
    id: "athens-santorini-7",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "GR", cities: ["athens", "santorini"], cityDays: { athens: 3, santorini: 4 } }],
      // The sunset in Oia is the reason most people come; OpenStreetMap ranks the castle there low.
      mustVisit: [{ name: "Citadel of Oia", placeId: "gr-santorini-place-9979217870" }],
      dates: { ...p.dates, start, days: 7 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["history", "beaches", "food", "photography"],
      transport: { walk: 2, bike: 0, car: 1, transit: 2, tours: 1 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "boutique", locationPref: "center", baseMode: "multi" },
    }),
  },
  {
    id: "bangkok-5",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "TH", cities: ["bangkok"] }],
      dates: { ...p.dates, start, days: 5 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["food", "religion", "nature", "nightlife", "shopping"],
      evening: "nightlife",
      transport: { walk: 2, bike: 0, car: 0, transit: 3, tours: 2 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "tbilisi-4",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "GE", cities: ["tbilisi"] }],
      dates: { ...p.dates, start, days: 4 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["food", "wine", "history", "city"],
      transport: { walk: 3, bike: 0, car: 0, transit: 2, tours: 1 },
      budget: { ...p.budget, level: "budget" },
      hotel: { ...p.hotel, type: "boutique", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "new-york-first-6",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "US", cities: ["new-york"] }],
      dates: { ...p.dates, start, days: 6 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      visitNumber: 1,
      effort: "high",
      interests: ["city", "museums", "shopping", "food", "photography"],
      evening: "culture",
      transport: { walk: 3, bike: 0, car: 0, transit: 3, tours: 0 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "london-family-5",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "GB", cities: ["london"] }],
      mustVisit: [{ name: "Natural History Museum", placeId: "gb-london-natural-history-museum-24436446" }],
      dates: { ...p.dates, start, days: 5 },
      party: { adults: 2, childrenAges: [7, 11], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["kids", "museums", "history", "city"],
      transport: { walk: 2, bike: 0, car: 0, transit: 3, tours: 0 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "apartment", locationPref: "station", baseMode: "single" },
    }),
  },
  {
    id: "paris-couple-4",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "FR", cities: ["paris"] }],
      dates: { ...p.dates, start, days: 4 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["museums", "food", "photography", "city", "shopping"],
      evening: "culture",
      transport: { walk: 3, bike: 0, car: 0, transit: 2, tours: 1 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "boutique", locationPref: "center", baseMode: "single" },
    }),
  },
  {
    id: "thai-islands-gulf-12",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "TH", cities: ["bangkok", "koh-phangan", "koh-samui"], cityDays: { bangkok: 3, "koh-phangan": 5, "koh-samui": 4 } }],
      dates: { ...p.dates, start, days: 12 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["beaches", "nature", "food", "nightlife", "religion"],
      evening: "nightlife",
      transport: { walk: 2, bike: 0, car: 1, transit: 3, tours: 2 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "boutique", locationPref: "beach", baseMode: "multi" },
    }),
  },
  {
    id: "phuket-phi-phi-krabi-10",
    patch: (p) => ({
      ...p,
      destinations: [{ countryCode: "TH", cities: ["phuket", "koh-phi-phi", "krabi"], cityDays: { phuket: 4, "koh-phi-phi": 2, krabi: 4 } }],
      dates: { ...p.dates, start, days: 10 },
      party: { adults: 2, childrenAges: [], infants: 0, stroller: false, seniors: 0 },
      effort: "medium",
      interests: ["beaches", "nature", "adventure", "food", "nightlife"],
      transport: { walk: 2, bike: 0, car: 1, transit: 3, tours: 2 },
      budget: { ...p.budget, level: "mid" },
      hotel: { ...p.hotel, type: "4star", locationPref: "beach", baseMode: "multi" },
    }),
  },
];

/** Outside the demo seed (PT/IT/JP) the planner needs the city records, as the wizard sends them. */
function withWorldCities(p: TripPreferences): TripPreferences {
  return {
    ...p,
    destinations: p.destinations.map((d) => {
      const file = join(process.cwd(), "data", "world", `${d.countryCode.toLowerCase()}.json`);
      if (["PT", "IT", "JP"].includes(d.countryCode) || !existsSync(file)) return d;
      const world = JSON.parse(readFileSync(file, "utf8")) as { cities: { slug: string; names: Record<string, string> & { en: string }; center: { lat: number; lng: number }; bbox: [number, number, number, number] }[] };
      const customCities = d.cities.map((slug) => {
        const c = world.cities.find((w) => w.slug === slug);
        if (!c) throw new Error(`${d.countryCode}: no city ${slug}`);
        return { slug: c.slug, names: c.names, center: c.center, bbox: c.bbox };
      });
      return { ...d, customCities };
    }),
  };
}

async function build(spec: Spec) {
  const preferences = withWorldCities(spec.patch(defaultTripPreferences(new Date(`${start}T00:00:00Z`))));
  const res = await fetch(`${base}/api/plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferences, locale: "he" }),
  });
  if (!res.ok) throw new Error(`${spec.id}: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { itinerary: unknown; places: unknown; cities: unknown; extras?: unknown; diagnostics: { unused: string[] } };
  const template = templateSchema.parse({
    id: spec.id,
    preferences,
    plan: { itinerary: data.itinerary, places: data.places, cities: data.cities, unused: data.diagnostics.unused, extras: data.extras },
    generatedAt: new Date().toISOString(),
  });
  writeFileSync(join(outDir, `${spec.id}.json`), JSON.stringify(template) + "\n");
  console.log(`${spec.id}: ${template.plan.itinerary.stats.places} places, ${template.plan.itinerary.days.length} days`);
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const only = process.env.ONLY?.split(",");
  for (const spec of specs) if (!only || only.includes(spec.id)) await build(spec);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
