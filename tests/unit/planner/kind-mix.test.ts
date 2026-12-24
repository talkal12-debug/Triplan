import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dedupePlaces, generateItinerary } from "@/lib/planner";
import { kindCounter, kindOf } from "@/lib/planner/kinds";
import type { PlannerCity, PlannerPlace } from "@/lib/planner/itinerary";
import { prefsFor } from "./helpers";

const world = (code: string) => JSON.parse(readFileSync(join(process.cwd(), "data", "world", `${code}.json`), "utf8")) as { cities: PlannerCity[]; places: PlannerPlace[] };

/** Visits per kind on each day of a plan. */
function kindsPerDay(itinerary: ReturnType<typeof generateItinerary>["itinerary"], places: PlannerPlace[]) {
  const byId = new Map(places.map((p) => [p.id, p]));
  return itinerary.days.map((d) => {
    const counts = new Map<string, number>();
    for (const a of d.activities) {
      const kind = a.placeId ? kindOf(byId.get(a.placeId)?.category ?? "") : null;
      if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    return counts;
  });
}

describe("kinds mix across days", () => {
  it("counts per kind and stops at the limit", () => {
    const k = kindCounter();
    expect(k.fits("square")).toBe(true);
    k.add("square");
    k.add("square");
    expect(k.fits("square")).toBe(false);
    k.add("beach");
    expect(k.fits("beach")).toBe(false);
    expect(k.fits("museum")).toBe(true); // museums have their own limit
  });

  it("Tel Aviv + Jerusalem: no day is all squares, at most two a day", () => {
    const { cities, places } = world("il");
    const sel = cities.filter((c) => c.slug === "tel-aviv" || c.slug === "jerusalem");
    const pool = places.filter((p) => sel.some((c) => c.slug === p.city));
    const prefs = prefsFor({ destinations: [{ countryCode: "IL", cities: ["tel-aviv", "jerusalem"] }], dates: { start: "2026-10-16", days: 7, arrivalTime: null, departureTime: null } });
    const { itinerary } = generateItinerary({ prefs, places: pool, cities: sel });
    for (const counts of kindsPerDay(itinerary, pool)) expect(counts.get("square") ?? 0).toBeLessThanOrEqual(2);
  });

  it("Barcelona with beaches wanted: one beach a day, spread over several days", () => {
    const { cities, places } = world("es");
    const sel = cities.filter((c) => c.slug === "barcelona");
    const pool = places.filter((p) => p.city === "barcelona");
    const prefs = prefsFor({ destinations: [{ countryCode: "ES", cities: ["barcelona"] }], dates: { start: "2026-10-16", days: 6, arrivalTime: null, departureTime: null }, interests: ["beaches", "city", "food"] });
    const { itinerary } = generateItinerary({ prefs, places: pool, cities: sel });
    const beachesPerDay = kindsPerDay(itinerary, pool).map((c) => c.get("beach") ?? 0);
    expect(Math.max(...beachesPerDay)).toBeLessThanOrEqual(1);
    expect(beachesPerDay.filter((n) => n > 0).length).toBeGreaterThanOrEqual(2);
  });

  it("a wished place is never held back by the limit", () => {
    const { cities, places } = world("il");
    const sel = cities.filter((c) => c.slug === "tel-aviv");
    const pool = places.filter((p) => p.city === "tel-aviv");
    const wish = pool.filter((p) => p.category === "square").slice(0, 4);
    expect(wish.length).toBe(4);
    const prefs = prefsFor({ destinations: [{ countryCode: "IL", cities: ["tel-aviv"] }], dates: { start: "2026-10-16", days: 2, arrivalTime: null, departureTime: null }, mustVisit: wish.map((p) => ({ name: p.nameLocal, placeId: p.id })) });
    const { itinerary } = generateItinerary({ prefs, places: pool, cities: sel });
    const placed = new Set(itinerary.days.flatMap((d) => d.activities.map((a) => a.placeId)));
    for (const p of wish) expect(placed.has(p.id)).toBe(true);
  });
});

describe("duplicate places", () => {
  it("keeps one entry per Wikidata item and city, the wished one when there is a choice", () => {
    const { places } = world("il");
    const twins = places.filter((p) => p.wikidata === "Q187702");
    expect(twins.length).toBe(2);
    const out = dedupePlaces(twins, { mustVisit: [{ name: "x", placeId: twins[1].id }] });
    expect(out.map((p) => p.id)).toEqual([twins[1].id]);
    expect(dedupePlaces(twins, { mustVisit: [] }).map((p) => p.id)).toEqual([twins[0].id]);
  });
});
