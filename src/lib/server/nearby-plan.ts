import "server-only";
import type { PlaceSeed } from "@/lib/data/schemas";
import type { Itinerary } from "@/lib/planner/itinerary";
import type { PlannerCity } from "@/lib/planner/itinerary";
import { defaultMeals, type TripPreferences } from "@/lib/planner/types";
import type { Locale } from "@/lib/i18n/locales";
import { getCountry, countryName } from "@/lib/data/countries";
import { affiliateIdsFromEnv, eveningLinks } from "@/lib/providers/affiliate";
import { nearbyVenues, type NearbyRequest } from "@/lib/providers/nearby";
import { hasLocalVenues, localVenues } from "@/lib/data/venues";
import { nominatimVenues } from "@/lib/providers/nominatim-pois";
import { getEvents } from "@/lib/providers/events/ticketmaster";
import { tryProvider } from "@/lib/providers/http";
import { styleKinds, type EventItem, type Evening, type Venue, type VenueKind } from "@/lib/nearby/schema";
import { guideFor, guideVenue, samePlace } from "@/lib/data/guide";
import type { GuideVenue } from "@/lib/data/guide-schema";
import { classificationNamesFor, rankEvents } from "@/lib/nearby/event-types";

export type NearbyPlan = {
  /** Restaurants around each meal, keyed by the meal activity id. */
  dining: Record<string, Venue[]>;
  /** One entry per day index. */
  evenings: Record<string, Evening>;
  eventsProvider: string;
};

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Where a meal happens: the stop before it, else the stop after it, else the day's base. */
function mealPoint(day: Itinerary["days"][number], index: number, placeById: Map<string, PlaceSeed>, base: { lat: number; lng: number }) {
  for (let i = index - 1; i >= 0; i--) {
    const p = day.activities[i].placeId ? placeById.get(day.activities[i].placeId!) : undefined;
    if (p) return { lat: p.lat, lng: p.lng };
  }
  for (let i = index + 1; i < day.activities.length; i++) {
    const p = day.activities[i].placeId ? placeById.get(day.activities[i].placeId!) : undefined;
    if (p) return { lat: p.lat, lng: p.lng };
  }
  return base;
}

/**
 * Restaurants near every meal, dinner + evening venues near every stay, and events
 * on each date (when an events provider is configured). One Overpass request for
 * the whole plan; failures leave the sections empty and add a note.
 */
export async function buildNearby(prefs: TripPreferences, itinerary: Itinerary, ctx: { places: PlaceSeed[]; cities: PlannerCity[] }, locale: Locale, notes: string[]): Promise<NearbyPlan> {
  const placeById = new Map(ctx.places.map((p) => [p.id, p]));
  const stayById = new Map(itinerary.stays.map((s) => [s.id, s]));
  const style = prefs.evening;
  // In a safari park the traveller eats at the lodge: no restaurants to look for.
  const isPark = (slug: string | undefined) => ctx.cities.find((c) => c.slug === slug)?.kind === "park";
  const requests: NearbyRequest[] = [];
  const mealAt = new Map<string, { lat: number; lng: number; countryCode: string; citySlug: string }>();
  for (const day of itinerary.days) {
    const stay = stayById.get(day.stayId);
    if (isPark(stay?.citySlug)) continue;
    const base = stay?.center ?? ctx.cities[0].center;
    const countryCode = stay?.countryCode ?? ctx.cities[0].countryCode;
    day.activities.forEach((a, i) => {
      if (a.kind !== "meal") return;
      const p = mealPoint(day, i, placeById, base);
      // Breakfast is a café; a quick lunch a café or a snack bar; other meals any restaurant.
      const code = a.reasons[0]?.code;
      const kinds: VenueKind[] | undefined = code === "breakfast_time" ? ["cafe"] : code === "quick_lunch" ? ["cafe", "fast_food"] : undefined;
      requests.push({ key: a.id, lat: p.lat, lng: p.lng, radiusM: kinds ? 700 : 500, group: "food", countryCode, ...(kinds ? { kinds } : {}) });
      mealAt.set(a.id, { lat: p.lat, lng: p.lng, countryCode, citySlug: day.citySlug });
    });
  }
  for (const stay of itinerary.stays) {
    if (isPark(stay.citySlug)) continue;
    requests.push({ key: `dinner:${stay.id}`, lat: stay.center.lat, lng: stay.center.lng, radiusM: 900, group: "food", countryCode: stay.countryCode });
    if (style !== "none") requests.push({ key: `evening:${stay.id}`, lat: stay.center.lat, lng: stay.center.lng, radiusM: 1500, group: "evening", countryCode: stay.countryCode, kinds: styleKinds[style] });
  }
  // Demo destinations ship their venues with the app; everything else asks Overpass (best effort).
  const local = requests.filter((r) => hasLocalVenues(r.countryCode));
  const remote = requests.filter((r) => !hasLocalVenues(r.countryCode));
  const venues: Record<string, Venue[]> = { ...localVenues(local, 6) };
  if (remote.length) {
    const fromOverpass = await tryProvider("overpass-nearby", () => nearbyVenues(remote, 6), null as Record<string, Venue[]> | null, notes);
    // Overpass unreachable: Nominatim, a few paced queries (meals first, then the evenings).
    const ordered = [...remote.filter((r) => r.group === "food"), ...remote.filter((r) => r.group !== "food")];
    Object.assign(venues, fromOverpass ?? (await tryProvider("nominatim-nearby", () => nominatimVenues(ordered, 6, 10), {} as Record<string, Venue[]>, notes)));
    if (!fromOverpass) notes.push("nearby: Nominatim fallback (Overpass unreachable)");
  }
  if (local.length) notes.push("nearby: shipped OpenStreetMap venues (data/venues)");
  const lightDinner = (prefs.meals ?? defaultMeals).main === "lunch";
  const allowFastFood = prefs.budget.level === "budget";
  // Vegetarians see the places OpenStreetMap marks as vegetarian or vegan first (stable: the order is kept otherwise).
  const vegFirst = (list: Venue[]) => ((prefs.meals ?? defaultMeals).vegetarian ? [...list].sort((a, b) => Number(b.hints.includes("vegetarian")) - Number(a.hints.includes("vegetarian"))) : list);
  const food = (list: Venue[] | undefined, fastFoodOk = allowFastFood) => vegFirst((list ?? []).filter((v) => fastFoodOk || v.kind !== "fast_food"));

  // Wikivoyage picks first (what travellers recommend), then OpenStreetMap's nearby places.
  const merge = (picked: Venue[], rest: Venue[], limit: number) => [...picked, ...rest.filter((v) => !picked.some((p) => samePlace(p, v)))].slice(0, limit);
  const dining: Record<string, Venue[]> = {};
  for (const r of requests) {
    if (r.group !== "food" || r.key.startsWith("dinner:")) continue;
    const at = mealAt.get(r.key);
    const guide = at ? guideFor(at.countryCode, at.citySlug) : null;
    const kinds = r.kinds;
    const close = (guide?.venues ?? [])
      .filter((v) => v.section === "eat" && (!kinds || kinds.includes(v.kind) || (kinds.includes("fast_food") && v.band === "budget")))
      .map((v, i) => guideVenue(v, at!, i))
      .filter((v) => v.distanceM <= 1500)
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 3);
    dining[r.key] = merge(close, food(venues[r.key], allowFastFood || !!kinds), 6);
  }
  const bandOrder: Record<string, GuideVenue["band"][]> = { budget: ["budget", "mid", null, "splurge"], mid: ["mid", null, "budget", "splurge"], luxury: ["splurge", "mid", null, "budget"] };
  // A light dinner starts from the cheaper places whatever the budget.
  const order = lightDinner ? bandOrder.budget : (bandOrder[prefs.budget.level] ?? bandOrder.mid);
  /** A different window of the list each evening of a stay, so the suggestions change from day to day. */
  const rotate = <T,>(list: T[], offset: number, n: number) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[(offset * n + i) % list.length]));
  /** One of each kind in turn (bar, pub, club...), so a city with many cafés still shows its bars. */
  const interleave = (list: Venue[], kinds: VenueKind[]) => {
    const groups = kinds.map((k) => list.filter((v) => v.kind === k));
    const out: Venue[] = [];
    for (let i = 0; out.length < list.length; i++) for (const g of groups) if (g[i]) out.push(g[i]);
    return out;
  };

  // Events: one query per stay for its date range, then split by day. With preferred kinds, a second
  // query restricted to them runs alongside, so a busy city cannot crowd them out; they come first.
  const eventsProvider = getEvents();
  const eventsByStay = new Map<string, EventItem[]>();
  const kinds = prefs.eventTypes;
  if (eventsProvider.name !== "none" && style !== "none") {
    for (const stay of itinerary.stays) {
      const query = { lat: stay.center.lat, lng: stay.center.lng, radiusKm: 15, start: addDays(prefs.dates.start, stay.fromDay), end: addDays(prefs.dates.start, stay.toDay), locale };
      const list = await tryProvider(
        `events:${stay.id}`,
        async () => {
          const [wanted, all] = await Promise.all([kinds.length ? eventsProvider.search({ ...query, classificationNames: classificationNamesFor(kinds) }) : [], eventsProvider.search(query)]);
          const seen = new Set<string>();
          return [...wanted, ...all].filter((e) => !seen.has(e.id) && seen.add(e.id));
        },
        [] as EventItem[],
        notes,
      );
      eventsByStay.set(stay.id, list);
    }
  }

  const ids = affiliateIdsFromEnv();
  const evenings: Record<string, Evening> = {};
  for (const day of itinerary.days) {
    const stay = stayById.get(day.stayId);
    if (!stay || isPark(stay.citySlug)) continue;
    const city = ctx.cities.find((c) => c.slug === stay.citySlug);
    const country = getCountry(stay.countryCode);
    const wanted = styleKinds[style];
    const nth = day.index - stay.fromDay;
    const guide = guideFor(stay.countryCode, stay.citySlug)?.venues ?? [];
    const asVenues = (list: GuideVenue[]) => list.map((v, i) => guideVenue(v, stay.center, i)).filter((v) => v.distanceM <= 10_000);
    // Each evening: two places in the traveller's price range and one from another (the splurge for most
    // travellers: that is where the famous ones sit, like Carnivore in Nairobi). Famous (Wikidata) first, then closest.
    const ranked = asVenues(guide.filter((v) => v.section === "eat" && v.kind === "restaurant")).sort((a, b) => Number(!!b.wikidata) - Number(!!a.wikidata) || a.distanceM - b.distanceM);
    const usual = ranked.filter((v) => order.slice(0, 2).includes(v.band ?? null));
    const other = ranked.filter((v) => !order.slice(0, 2).includes(v.band ?? null)).sort((a, b) => order.indexOf(b.band ?? null) - order.indexOf(a.band ?? null));
    const eat = [...rotate(usual, nth, other.length ? 2 : 3), ...rotate(other, nth, 1)];
    if (eat.length < 3) eat.push(...ranked.filter((v) => !eat.includes(v)).slice(0, 3 - eat.length));
    const drink = interleave(asVenues(guide.filter((v) => v.section === "drink" && wanted.includes(v.kind))).sort((a, b) => a.distanceM - b.distanceM), wanted);
    const stayVenues = interleave((venues[`evening:${stay.id}`] ?? []).filter((v) => wanted.includes(v.kind)), wanted);
    evenings[String(day.index)] = {
      style,
      center: stay.center,
      dinner: merge(eat, food(venues[`dinner:${stay.id}`], allowFastFood || lightDinner), 5),
      ...(lightDinner ? { lightDinner: true } : {}),
      venues: merge(rotate(drink, nth, 3), stayVenues, 6),
      events: rankEvents((eventsByStay.get(stay.id) ?? []).filter((e) => e.start.slice(0, 10) === day.date), kinds).slice(0, 8),
      eventsSource: eventsProvider.name === "none" ? null : eventsProvider.name,
      links: style === "none" ? [] : eveningLinks({ city: city?.names.en ?? stay.citySlug, countryCode: stay.countryCode, countryName: country ? countryName(country, "en") : undefined, date: day.date, style }, ids),
    };
  }
  return { dining, evenings, eventsProvider: eventsProvider.name };
}
