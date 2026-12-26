import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { generateItinerary } from "@/lib/planner";
import { isAvoidedKind } from "@/lib/planner/avoid";
import { getWorldCities, getWorldPlaces } from "@/lib/data/world";
import { assertInvariants, prefsFor, visitIds } from "./helpers";
import type { Avoid, MustVisit } from "@/lib/planner/types";

/** "What we'd rather skip" (wishlist step): kinds of places and named places stay out of the plan. */
function trip(cc: string, city: string, avoid: Avoid, mustVisit: MustVisit[] = []) {
  const cities = getWorldCities(cc).filter((c) => c.slug === city);
  const places = getWorldPlaces(cc, city);
  const prefs = prefsFor({
    destinations: [{ countryCode: cc, cities: [city] }],
    dates: { start: "2027-04-12", days: 4, arrivalTime: null, departureTime: null },
    interests: ["history", "religion", "museums", "architecture" as never],
    avoid,
    mustVisit,
  });
  const { itinerary } = generateItinerary({ prefs, places, cities });
  assertInvariants(itinerary, prefs, places);
  return visitIds(itinerary).map((id) => places.find((p) => p.id === id)!);
}

describe("places to skip", () => {
  it("tells mosques, churches and synagogues apart by name", () => {
    const base = getWorldPlaces("TR", "istanbul")[0];
    const named = (en: string, category = "church" as const, tags = base.tags) => ({ ...base, id: en, names: { en }, category, tags });
    expect(isAvoidedKind(named("Blue Mosque"), "mosques")).toBe(true);
    expect(isAvoidedKind(named("Blue Mosque"), "churches")).toBe(false);
    expect(isAvoidedKind(named("St. Anthony of Padua Church"), "churches")).toBe(true);
    expect(isAvoidedKind(named("Neve Shalom Synagogue"), "synagogues")).toBe(true);
    expect(isAvoidedKind(named("Neve Shalom Synagogue"), "churches")).toBe(false);
    // Hagia Sophia is a landmark that was a church and is a mosque: "Ayasofya Camii" in Turkish.
    expect(isAvoidedKind({ ...named("Hagia Sophia", "landmark" as never), names: { en: "Hagia Sophia", local: "Ayasofya-i Kebir Cami-i Şerifi" } }, "mosques")).toBe(true);
  });

  it("a plan for Istanbul without mosques and museums has neither", () => {
    const visits = trip("TR", "istanbul", { kinds: ["mosques", "museums"], places: [] });
    expect(visits.length).toBeGreaterThan(8);
    expect(visits.filter((p) => /mosque|camii/i.test(p.names.en))).toEqual([]);
    expect(visits.filter((p) => p.category === "museum")).toEqual([]);
    // Without the filter the same trip has both.
    const free = trip("TR", "istanbul", { kinds: [], places: [] });
    expect(free.some((p) => /mosque/i.test(p.names.en))).toBe(true);
  });

  it("a named place is skipped, unless it is also on the must-visit list", () => {
    const places = getWorldPlaces("TR", "istanbul");
    // Typed in lower case, matched by name: the plan's grandest stop goes.
    const top = trip("TR", "istanbul", { kinds: [], places: [] }).sort((a, b) => b.iconicity - a.iconicity)[0];
    expect(trip("TR", "istanbul", { kinds: [], places: [{ name: top.names.en.toLowerCase(), placeId: null }] }).some((p) => p.id === top.id)).toBe(false);
    // Skipping mosques but insisting on the Blue Mosque keeps that one.
    const blue = places.find((p) => p.names.en === "Blue Mosque")!;
    const visits = trip("TR", "istanbul", { kinds: ["mosques"], places: [] }, [{ name: blue.names.en, placeId: blue.id }]);
    expect(visits.some((p) => p.id === blue.id)).toBe(true);
    expect(visits.filter((p) => p.id !== blue.id && isAvoidedKind(p, "mosques"))).toEqual([]);
  });
});
