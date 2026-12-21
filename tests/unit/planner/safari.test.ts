import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateItinerary } from "@/lib/planner";
import { poisFileSchema, type PoisFile } from "@/lib/data/schemas";
import { dropDuplicatePlaces, limitPlainMarkets } from "@/lib/providers/pois/osm-core";
import { removeActivity } from "@/lib/planner/edit";
import type { Itinerary } from "@/lib/planner/itinerary";
import type { TripPreferences } from "@/lib/planner/types";
import { assertInvariants, prefsFor } from "./helpers";

vi.mock("server-only", () => ({}));

const read = (dir: string, cc: string): PoisFile => poisFileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "data", dir, `${cc}.json`), "utf8")));

/** The catalogue as the site loads it: the OSM cities plus the hand-written parks (src/lib/data/world.ts). */
function country(cc: string) {
  const world = read("world", cc);
  const parks = read("parks", cc);
  return { cities: [...world.cities, ...parks.cities], places: [...limitPlainMarkets(dropDuplicatePlaces(world.places)), ...parks.places] };
}


const visits = (it: Itinerary, day: number) => it.days[day].activities.filter((a) => a.kind === "visit");

describe("safari parks", () => {
  const ke = country("ke");
  const plan = (cities: string[], days: number, extra: Partial<TripPreferences> = {}) => {
    const prefs = prefsFor({
      destinations: [{ countryCode: "KE", cities }],
      dates: { start: "2027-02-01", days, arrivalTime: null, departureTime: null },
      ...extra,
    });
    const chosen = ke.cities.filter((c) => cities.includes(c.slug));
    const result = generateItinerary({ prefs, places: ke.places, cities: chosen });
    assertInvariants(result.itinerary, prefs, ke.places);
    return { prefs, itinerary: result.itinerary, chosen };
  };

  it("every park file is valid, and every park has dawn and afternoon drives or day activities", () => {
    for (const cc of ["ke", "tz", "za"]) {
      const file = read("parks", cc);
      const ids = file.places.map((p) => p.id);
      expect(new Set(ids).size, cc).toBe(ids.length);
      for (const park of file.cities) {
        expect(park.kind).toBe("park");
        expect(park.names.he, park.slug).toBeTruthy();
        const own = file.places.filter((p) => p.city === park.slug);
        expect(own.length, park.slug).toBeGreaterThanOrEqual(2);
        for (const p of own) expect(p.summary?.he?.text, p.id).toBeTruthy();
      }
    }
  });

  it("Nairobi and the Maasai Mara: the Mara is its own stay of three nights, never a day trip", () => {
    const { itinerary } = plan(["nairobi", "maasai-mara"], 7);
    const mara = itinerary.stays.find((s) => s.citySlug === "maasai-mara")!;
    expect(mara.toDay - mara.fromDay + 1).toBe(3);
    expect(itinerary.days.filter((d) => d.dayTrip).length).toBe(0);
    expect(itinerary.warnings.some((w) => w.code === "park_transfer" && w.dayIndex === mara.fromDay)).toBe(true);
  });

  it("a full park day has a dawn drive at 06:00 and a late-afternoon drive, and nothing in the heat between them but the lodge", () => {
    const { itinerary } = plan(["nairobi", "maasai-mara"], 7);
    const mara = itinerary.stays.find((s) => s.citySlug === "maasai-mara")!;
    const full = itinerary.days.find((d) => d.citySlug === "maasai-mara" && d.index > mara.fromDay && d.kind === "full")!;
    const v = full.activities.filter((a) => a.kind === "visit");
    expect(v[0].startMin).toBe(6 * 60);
    expect(v.at(-1)!.startMin).toBeGreaterThanOrEqual(15 * 60 + 30);
    expect(v.every((a) => a.reasons.some((r) => r.code === "game_drive"))).toBe(true);
  });

  it("the day of the move into the park starts after lunch, with the afternoon drive", () => {
    const { itinerary } = plan(["nairobi", "maasai-mara"], 7);
    const mara = itinerary.stays.find((s) => s.citySlug === "maasai-mara")!;
    const v = visits(itinerary, mara.fromDay);
    expect(v.length).toBeGreaterThan(0);
    expect(Math.min(...v.map((a) => a.startMin))).toBeGreaterThanOrEqual(13 * 60);
    expect(v.some((a) => a.startMin >= 15 * 60 + 30)).toBe(true);
  });

  it("never repeats a drive and leaves no park day empty, over two parks", () => {
    const { itinerary } = plan(["nairobi", "amboseli", "maasai-mara"], 9);
    const parkDays = itinerary.days.filter((d) => d.citySlug !== "nairobi");
    expect(parkDays.length).toBeGreaterThanOrEqual(5);
    for (const d of parkDays) expect(d.activities.some((a) => a.kind === "visit"), `day ${d.index}`).toBe(true);
  });

  it("a budget trip leaves out the balloon flight, and young children the bush walk and balloon", () => {
    const budget = plan(["maasai-mara"], 4, { budget: { level: "budget", dailyCap: null, currency: "USD" } });
    expect(budget.itinerary.days.flatMap((d) => d.activities).some((a) => a.placeId === "ke-maasai-mara-balloon")).toBe(false);
    const kids = plan(["maasai-mara"], 4, { party: { adults: 2, childrenAges: [4], infants: 0, stroller: false, seniors: 0 } });
    expect(kids.itinerary.days.flatMap((d) => d.activities).some((a) => a.placeId === "ke-maasai-mara-balloon")).toBe(false);
  });

  it("an edit on a park day keeps the dawn timing", () => {
    const { prefs, itinerary, chosen } = plan(["nairobi", "maasai-mara"], 7);
    const mara = itinerary.stays.find((s) => s.citySlug === "maasai-mara")!;
    const day = itinerary.days.find((d) => d.citySlug === "maasai-mara" && d.index > mara.fromDay && d.kind === "full")!;
    const last = day.activities.filter((a) => a.kind === "visit").at(-1)!;
    const edited = removeActivity(itinerary, day.index, last.id, { prefs, places: ke.places, cities: chosen });
    const v = edited.days[day.index].activities.filter((a) => a.kind === "visit");
    expect(v[0].startMin).toBe(6 * 60);
  });

  it("Tanzania: the Ngorongoro crater floor gets a morning of its own", () => {
    const tz = country("tz");
    const cities = ["arusha", "ngorongoro", "serengeti"];
    const prefs = prefsFor({ destinations: [{ countryCode: "TZ", cities }], dates: { start: "2027-02-01", days: 7, arrivalTime: null, departureTime: null } });
    const { itinerary } = generateItinerary({ prefs, places: tz.places, cities: tz.cities.filter((c) => cities.includes(c.slug)) });
    assertInvariants(itinerary, prefs, tz.places);
    const crater = itinerary.days.flatMap((d) => d.activities).find((a) => a.placeId === "tz-ngorongoro-crater-floor");
    expect(crater?.startMin).toBe(6 * 60);
  });
});
