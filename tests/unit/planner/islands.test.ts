import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { generateItinerary } from "@/lib/planner";
import { getWorldCities, getWorldPlaces, withoutTripsToStays } from "@/lib/data/world";
import { dropUnwantedPlaces } from "@/lib/providers/pois/osm-core";
import { assertInvariants, prefsFor, visitIds } from "./helpers";

/**
 * The Thai islands: the catalogue gets a hand-written layer (data/curated/th.json) with Hebrew names,
 * descriptions and rank for what people come for, waterfalls and boat trips OSM lacks, and no animal shows.
 * A move onto or off an island takes the morning.
 */
const ISLANDS = ["phuket", "krabi", "koh-samui", "koh-phangan", "koh-tao", "koh-phi-phi", "koh-lanta", "koh-chang"];

function trip(cities: string[], days: number, cityDays?: Record<string, number>) {
  const all = getWorldCities("TH").filter((c) => cities.includes(c.slug));
  const places = cities.flatMap((c) => getWorldPlaces("TH", c));
  const prefs = prefsFor({
    destinations: [{ countryCode: "TH", cities, ...(cityDays ? { cityDays } : {}) }],
    dates: { start: "2027-02-08", days, arrivalTime: null, departureTime: null },
    interests: ["beaches", "nature", "food", "religion"],
    hotel: { type: "boutique", locationPref: "beach", baseMode: "multi" } as never,
  });
  const { itinerary } = generateItinerary({ prefs, places, cities: all });
  return { itinerary, prefs, places };
}

describe("Thai islands", () => {
  it("each island has a catalogue in Hebrew and none of the animal shows", () => {
    for (const slug of ISLANDS) {
      const places = getWorldPlaces("TH", slug);
      expect(places.length, slug).toBeGreaterThanOrEqual(15);
      expect(places.every((p) => p.names.he), slug).toBe(true);
      expect(dropUnwantedPlaces(places).length, slug).toBe(places.length);
      expect(places.some((p) => /elephant (trek|ride)|tiger (kingdom|park)|crocodile farm|nudist/i.test(p.names.en)), slug).toBe(false);
    }
  });

  it("keeps sanctuaries, drops rides and shows", () => {
    const base = getWorldPlaces("TH", "phuket")[0];
    const named = (en: string, category = base.category) => ({ ...base, id: en, names: { ...base.names, en }, category });
    const kept = dropUnwantedPlaces([named("Elephant Nature Park"), named("Phuket Elephant Sanctuary"), named("Elephant Trekking Camp"), named("Tiger Kingdom", "zoo"), named("Nudist Beach", "beach")]);
    expect(kept.map((p) => p.names.en)).toEqual(["Elephant Nature Park", "Phuket Elephant Sanctuary"]);
  });

  it("Koh Phangan's full days reach its waterfalls and the Ang Thong boat", () => {
    const { itinerary, prefs, places } = trip(["koh-phangan"], 5);
    assertInvariants(itinerary, prefs, places);
    const names = new Set(visitIds(itinerary).map((id) => places.find((p) => p.id === id)!.names.en));
    expect([...names].some((n) => /Waterfall/.test(n))).toBe(true);
    expect([...names].some((n) => /Haad Rin/.test(n))).toBe(true);
  });

  it("the day of a move onto or off an island starts after lunch, with a note", () => {
    const { itinerary } = trip(["koh-samui", "koh-phangan"], 8, { "koh-samui": 4, "koh-phangan": 4 });
    const move = itinerary.days.find((d) => d.index > 0 && d.activities.some((a) => a.kind === "hotel_checkout"))!;
    const first = move.activities.find((a) => a.kind === "visit");
    expect(first?.startMin ?? 13 * 60).toBeGreaterThanOrEqual(13 * 60);
    expect(itinerary.warnings.some((w) => w.code === "slow_move" && w.dayIndex === move.index)).toBe(true);
  });

  it("drops the Phi Phi day trip from Phuket when the trip sleeps on Phi Phi", () => {
    const phuket = getWorldPlaces("TH", "phuket");
    const boat = phuket.filter((p) => p.tripTo === "koh-phi-phi");
    expect(boat.length).toBe(1);
    expect(withoutTripsToStays(phuket, [{ slug: "phuket" }])).toContain(boat[0]);
    expect(withoutTripsToStays(phuket, [{ slug: "phuket" }, { slug: "koh-phi-phi" }])).not.toContain(boat[0]);
  });

  it("night markets without hours open in the evening", () => {
    const markets = getWorldPlaces("TH").filter((p) => p.category === "market" && /night market/i.test(p.names.en));
    expect(markets.length).toBeGreaterThan(0);
    expect(markets.every((p) => p.openingHours)).toBe(true);
  });
});
