import { describe, expect, it } from "vitest";
import { generateItinerary } from "@/lib/planner";
import { defaultMeals, type MealPrefs } from "@/lib/planner/types";
import { assertInvariants, loadMany, prefsFor } from "./helpers";

/** Meal preferences (wizard, interests step): breakfast out, which meal is the real one, market lunches. */
const data = loadMany(["JP"]);
const tokyo = data.cities.find((c) => c.slug === "tokyo")!;
const places = data.places.filter((p) => p.city === "tokyo");
const plan = (meals: Partial<MealPrefs>) => {
  const prefs = prefsFor({
    destinations: [{ countryCode: "JP", cities: ["tokyo"] }],
    dates: { start: "2026-10-12", days: 5, arrivalTime: "18:00", departureTime: "20:00" },
    interests: ["food", "city", "history"],
    meals: { ...defaultMeals, ...meals },
  });
  return { prefs, itinerary: generateItinerary({ prefs, places, cities: [tokyo] }).itinerary };
};
const meals = (day: { activities: { kind: string; reasons: { code: string }[] }[] }, code: string) => day.activities.filter((a) => a.kind === "meal" && a.reasons[0]?.code === code);
const fullDays = (it: ReturnType<typeof plan>["itinerary"]) => it.days.filter((d) => d.kind === "full" && !d.activities.some((a) => a.kind === "hotel_checkout"));

describe("meal preferences", () => {
  it("keeps the old day by default: no breakfast in the plan, an hour's lunch", () => {
    const { itinerary } = plan({});
    for (const day of itinerary.days) expect(meals(day, "breakfast_time")).toHaveLength(0);
    const lunch = itinerary.days.flatMap((d) => meals(d, "lunch_time"))[0] as unknown as { startMin: number; endMin: number };
    expect(lunch.endMin - lunch.startMin).toBe(50);
  });

  it("starts every full day with breakfast out, before the first stop", () => {
    const { prefs, itinerary } = plan({ breakfast: "out" });
    assertInvariants(itinerary, prefs, places);
    for (const day of fullDays(itinerary)) {
      expect(day.activities[0].kind).toBe("meal");
      expect(day.activities[0].reasons[0].code).toBe("breakfast_time");
      expect(day.activities[0].startMin).toBeLessThan(9 * 60);
    }
    // Not after an evening landing.
    expect(meals(itinerary.days[0], "breakfast_time")).toHaveLength(0);
  });

  it("makes lunch quick when dinner is the real meal", () => {
    const { prefs, itinerary } = plan({ main: "dinner" });
    assertInvariants(itinerary, prefs, places);
    const quick = itinerary.days.flatMap((d) => meals(d, "quick_lunch")) as unknown as { startMin: number; endMin: number }[];
    expect(quick.length).toBeGreaterThan(0);
    for (const m of quick) expect(m.endMin - m.startMin).toBe(25);
    expect(itinerary.days.flatMap((d) => meals(d, "lunch_time"))).toHaveLength(0);
  });

  it("has lunch at a food market when the traveller likes markets", () => {
    const { prefs, itinerary } = plan({ markets: true });
    assertInvariants(itinerary, prefs, places);
    const byId = new Map(places.map((p) => [p.id, p]));
    const marketLunches = itinerary.days.flatMap((d) => d.activities.filter((a) => a.reasons.some((r) => r.code === "market_lunch")));
    expect(marketLunches.length).toBeGreaterThan(0);
    for (const a of marketLunches) {
      expect(byId.get(a.placeId!)!.category).toBe("market");
      expect(a.startMin).toBeGreaterThanOrEqual(12 * 60);
    }
    // A market lunch replaces the generic one that day.
    for (const day of itinerary.days) if (day.activities.some((a) => a.reasons.some((r) => r.code === "market_lunch"))) expect(meals(day, "lunch_time")).toHaveLength(0);
  });
});
