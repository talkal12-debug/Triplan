import { describe, expect, it } from "vitest";
import { generateItinerary } from "@/lib/planner";
import { itinerarySchema } from "@/lib/planner/itinerary";
import { assertInvariants, loadMany, prefsFor } from "./helpers";

/**
 * A flight that lands late at night (bug report from a user, Warsaw): the two-hour
 * buffer after landing used to push the hotel check-in past midnight, and the plan
 * failed schema validation ("startMin too big"). Late arrivals and early departures
 * must still give a valid plan.
 */
describe("late arrival / early departure", () => {
  const data = loadMany(["PT"]);
  const lisbon = data.cities.find((c) => c.slug === "lisbon")!;
  const places = data.places.filter((p) => p.city === "lisbon");

  for (const [arrivalTime, departureTime] of [
    ["21:30", "18:00"],
    ["22:45", "18:00"],
    ["23:30", "18:00"],
    ["23:59", "02:00"],
    ["00:30", "01:00"],
  ] as const) {
    it(`lands ${arrivalTime}, leaves ${departureTime}: valid plan`, () => {
      for (const days of [1, 5]) {
        const prefs = prefsFor({
          destinations: [{ countryCode: "PT", cities: ["lisbon"] }],
          dates: { start: "2027-01-27", days, arrivalTime, departureTime },
          interests: ["city", "food", "museums"],
        });
        const { itinerary } = generateItinerary({ prefs, places, cities: [lisbon] });
        const parsed = itinerarySchema.safeParse(itinerary);
        expect(parsed.success, JSON.stringify(parsed.error?.issues?.slice(0, 2))).toBe(true);
        assertInvariants(itinerary, prefs, places);
        const checkin = itinerary.days[0].activities.find((a) => a.kind === "hotel_checkin");
        expect(checkin).toBeDefined();
      }
    });
  }
});
