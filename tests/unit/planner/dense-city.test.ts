import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateItinerary } from "@/lib/planner";
import { haversineKm } from "@/lib/planner/geo";
import { clusterPlaces, splitOversized } from "@/lib/planner/clustering";
import { poisFileSchema } from "@/lib/data/schemas";
import type { ScoredPlace } from "@/lib/planner/scoring";
import { assertInvariants, prefsFor, visitIds } from "./helpers";

/**
 * Dense cities chain into one huge cluster (all of Manhattan): days then mixed both ends of town,
 * and a long list of minor museums outranked the Statue of Liberty. The big cluster is now cut into
 * day-sized areas, a cluster is worth its best places (plus a bonus for icons), and a lone icon a short
 * hop away joins the nearest day.
 */
function world(code: string, city: string) {
  const file = poisFileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "data", "world", `${code}.json`), "utf8")));
  return { places: file.places.filter((p) => p.city === city), cities: file.cities.filter((c) => c.slug === city) };
}

const idOf = (places: { id: string; names: { en: string } }[], en: string) => places.find((p) => p.names.en === en)!.id;

describe("dense city", () => {
  const ny = world("us", "new-york");
  const prefs = prefsFor({
    destinations: [{ countryCode: "US", cities: ["new-york"] }],
    dates: { start: "2027-05-10", days: 6, arrivalTime: null, departureTime: null },
    visitNumber: 1,
    effort: "high",
    interests: ["city", "museums", "shopping", "food", "photography"],
  });
  const { itinerary } = generateItinerary({ prefs, places: ny.places, cities: ny.cities });
  const byId = new Map(ny.places.map((p) => [p.id, p]));

  it("a first visit to New York has its icons", () => {
    assertInvariants(itinerary, prefs, ny.places);
    const ids = new Set(visitIds(itinerary));
    for (const name of ["Statue of Liberty", "Central Park", "Empire State Building", "Times Square"]) {
      expect(ids.has(idOf(ny.places, name)), name).toBe(true);
    }
  });

  it("each day stays in one part of town", () => {
    for (const day of itinerary.days) {
      const pts = day.activities.filter((a) => a.kind === "visit").map((a) => byId.get(a.placeId!)!);
      // Ignore the one lone icon a day may hop to (the Statue of Liberty is offshore).
      const land = pts.filter((p) => p.names.en !== "Statue of Liberty");
      const spread = Math.max(0, ...land.flatMap((a) => land.map((b) => haversineKm(a, b))));
      expect(spread, `day ${day.index}`).toBeLessThan(7);
    }
  });

  it("cuts a chain of places across town into pieces, and leaves a compact one alone", () => {
    const line: ScoredPlace[] = Array.from({ length: 20 }, (_, i) => ({
      place: { ...ny.places[0], id: `p${i}`, lat: 40.7 + i * 0.01, lng: -74, visitMinutes: 60 },
      score: 0.5,
    }));
    const pieces = splitOversized(line, 1.2);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.flat()).toHaveLength(20);
    const compact = line.slice(0, 6).map((m, i) => ({ ...m, place: { ...m.place, lat: 40.7 + i * 0.001 } }));
    expect(splitOversized(compact, 1.2)).toHaveLength(1);
    // Through clusterPlaces: the chain no longer comes back as one cluster.
    expect(clusterPlaces(line, "x", 1.2).length).toBeGreaterThan(1);
  });
});
