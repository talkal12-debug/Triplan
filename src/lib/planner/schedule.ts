import type { DayBudget } from "./budgets";
import { hasChildren } from "./budgets";
import { estimateTravel, haversineKm, tourOrder, walkedKm, type LatLng } from "./geo";
import type { Activity, DayStats, ItineraryDay, PlannerPlace, Reason, Transit, Warning } from "./itinerary";
import { closesAt, earliestOpenStart, opensAt, opensOnDate } from "./opening";
import { addDays, type DayPlan } from "./assign";
import { kindCounter } from "./kinds";
import type { ScoredPlace } from "./scoring";
import { defaultMeals, type TripPreferences } from "./types";

export type ScheduleContext = {
  prefs: TripPreferences;
  budget: DayBudget;
  /** Where the day starts and ends. */
  base: LatLng;
  /** Extra places of the same city to substitute closed ones or fill a light day. */
  pool: ScoredPlace[];
  /** Keep the given candidate order (user-arranged) instead of routing. */
  fixedOrder?: boolean;
  /** Place ids that must stay in the plan (and keep their order). */
  locked?: Set<string>;
  /** Real routing (milestone 6). Returns null when a pair/mode is unknown -> estimate. */
  travel?: (a: LatLng, b: LatLng, mode: Transit["mode"]) => Transit | null;
  /** Beaches within reach of the base (relax trip style), nearest first; the day's beach block uses them. */
  beaches?: PlannerPlace[];
  /** A day in a safari park: drives leave from the lodge at dawn and in the late afternoon. */
  park?: boolean;
};

/**
 * Relax trips ("beach holiday"): most days are a beach or hotel block until mid-afternoon
 * followed by at most two stops; every third full day is an outing with a normal, lighter
 * sightseeing schedule. Arrival and departure days are relax days.
 */
export function isRelaxDay(prefs: Pick<TripPreferences, "tripStyle">, day: Pick<DayPlan, "kind" | "dayIndex" | "isDayTrip">): boolean {
  if (day.isDayTrip) return false;
  // Mixed trips: full days alternate, sightseeing first, then a beach day (days 2, 4, ...).
  // Arrival and departure days stay sightseeing days.
  if (prefs.tripStyle === "mixed") return day.kind === "full" && day.dayIndex > 0 && day.dayIndex % 2 === 0;
  if (prefs.tripStyle !== "relax") return false;
  return !(day.kind === "full" && day.dayIndex % 3 === 2);
}
const LEISURE_END = 15 * 60;
const RELAX_MAX_VISITS = 2;
/** An outing inside a beach holiday is a lighter day: "a little sightseeing", not a full route. */
const RELAX_OUTING_MAX_VISITS = 4;

/** Best transit between two points: real numbers when the lookup has them, else the estimate. */
export function travelBetween(a: LatLng, b: LatLng, prefs: TripPreferences, lookup?: ScheduleContext["travel"]): Transit {
  const est = estimateTravel(a, b, prefs);
  if (!lookup) return est;
  const real = lookup(a, b, est.mode);
  if (real) return real;
  // The estimate picked a mode we cannot route (transit): try walking if it is short.
  if (est.mode === "transit") {
    const walk = lookup(a, b, "walk");
    if (walk && walk.meters <= 1800 && prefs.transport.walk > 0) return walk;
  }
  return est;
}

const weekdayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function weekdayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return weekdayNames[d.getUTCDay()];
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * "Why this, why now": the reasons that come from the clock. A place that shuts
 * at lunchtime goes first and says so; one that opens late goes after; one that
 * is closed on other days of the trip explains why it landed on this one; a
 * viewpoint at the end of the day is there for the sunset.
 */
export function timingReasons(place: PlannerPlace, date: string, startMin: number, visitIndex: number, tripDates: string[]): Reason[] {
  const reasons: Reason[] = [];
  const closes = closesAt(place, date, startMin);
  if (closes !== null && closes <= 16 * 60 && visitIndex <= 1) reasons.push({ code: "closes_early", params: { time: hhmm(closes) } });
  const opens = opensAt(place, date);
  if (opens !== null && opens >= 11 * 60 + 30 && startMin >= opens) reasons.push({ code: "opens_late", params: { time: hhmm(opens) } });
  const closedDays = tripDates.filter((d) => d !== date && opensOnDate(place, d) === "closed").map(weekdayOf);
  if (closedDays.length > 0) reasons.push({ code: "closed_other_days", params: { weekdays: [...new Set(closedDays)].join(",") } });
  if (place.category === "viewpoint" && startMin >= 16 * 60 + 30) reasons.push({ code: "sunset_last", params: {} });
  return reasons;
}

function reasonsFor(
  place: PlannerPlace,
  transit: Transit | null,
  isFirst: boolean,
  day: DayPlan,
  prefs: TripPreferences,
  startMin: number,
  visitIndex: number,
  park = false,
): Reason[] {
  const reasons: Reason[] = [];
  if (park) {
    // Dawn and late-afternoon drives say why they are at that hour (a midday boat ride does not).
    const opens = opensAt(place, day.date) ?? 0;
    const closes = closesAt(place, day.date, opens) ?? 24 * 60;
    if (closes <= 11 * 60) reasons.push({ code: "game_drive", params: { part: "morning" } });
    else if (opens >= 15 * 60) reasons.push({ code: "game_drive", params: { part: "afternoon" } });
  }
  if (prefs.mustVisit.some((m) => m.placeId === place.id)) reasons.push({ code: "must_visit", params: {} });
  const tripDates = Array.from({ length: prefs.dates.days }, (_, i) => addDays(prefs.dates.start, i));
  reasons.push(...timingReasons(place, day.date, startMin, visitIndex, tripDates));
  if (transit) {
    if (isFirst && transit.minutes <= 25) reasons.push({ code: "near_base", params: { minutes: transit.minutes, mode: transit.mode } });
    else if (!isFirst) reasons.push({ code: "near_previous", params: { minutes: transit.minutes, mode: transit.mode } });
  }
  const matched = prefs.interests.find((i) => place.tags.includes(i));
  if (matched) reasons.push({ code: matched === prefs.interests[0] ? "top_interest" : "interest_match", params: { interest: matched } });
  if (prefs.visitNumber === 1 && place.iconicity >= 0.85) reasons.push({ code: "iconic_first_visit", params: {} });
  if (prefs.visitNumber === 3 && (place.tags.includes("hidden") || place.tags.includes("local"))) {
    reasons.push({ code: "hidden_gem_returning", params: {} });
  }
  if (hasChildren(prefs) && place.kidFriendly) reasons.push({ code: "kid_friendly", params: {} });
  if (place.openingHours) reasons.push({ code: "open_on_day", params: { weekday: weekdayOf(day.date) } });
  else reasons.push({ code: "unverified_hours", params: {} });
  if (place.requiresAdvanceBooking) reasons.push({ code: "advance_booking", params: {} });
  if (day.isDayTrip) reasons.push({ code: "day_trip", params: { city: day.citySlug } });
  if (day.kind === "arrival") reasons.push({ code: "half_day_arrival", params: {} });
  if (day.kind === "departure") reasons.push({ code: "half_day_departure", params: {} });
  return reasons;
}

/**
 * The visits of a day in a safari park, in time order: a dawn activity (it closes by 11:00: a game drive,
 * a balloon flight, a bush walk), then flexible ones, then a late-afternoon drive (it opens at 15:00 or later).
 * The arrival day of the trip has no dawn slot and the departure day no evening one. Candidates come from the
 * day's own list and the park's pool, best first.
 */
export function parkDayOrder(candidates: ScoredPlace[], pool: ScoredPlace[], day: DayPlan, startMin: number): { ordered: ScoredPlace[]; dropped: ScoredPlace[]; fromPool: ScoredPlace[] } {
  const all = [...candidates, ...pool.filter((p) => !candidates.includes(p))].filter((c) => opensOnDate(c.place, day.date) !== "closed");
  const opens = (c: ScoredPlace) => opensAt(c.place, day.date) ?? 0;
  const closes = (c: ScoredPlace) => closesAt(c.place, day.date, opens(c)) ?? 24 * 60;
  const dawn = (c: ScoredPlace) => closes(c) <= 11 * 60;
  const evening = (c: ScoredPlace) => opens(c) >= 15 * 60;
  const best = (list: ScoredPlace[]) => [...list].sort((a, b) => b.score - a.score)[0];
  const arrival = day.kind === "arrival" || day.kind === "arrival_departure";
  const departure = day.kind === "departure" || day.kind === "arrival_departure";
  // After a midday arrival lunch comes first; a long visit that no longer fits waits for a later day.
  const from = startMin >= 11 * 60 ? startMin + 60 : startMin;
  const fits = (c: ScoredPlace) => closes(c) - Math.max(opens(c), from) >= c.place.visitMinutes;
  const morning = !arrival && startMin + 30 <= 6 * 60 + 30 ? best(all.filter(dawn)) : undefined;
  const afternoon = !departure ? best(all.filter(evening)) : undefined;
  // In between: the rest, best first (a village visit, a boat ride, the crater floor); the scheduler drops what does not fit.
  const middle = all.filter((c) => !dawn(c) && !evening(c) && fits(c)).sort((a, b) => b.score - a.score);
  const ordered = [...(morning ? [morning] : []), ...middle, ...(afternoon ? [afternoon] : [])];
  return {
    ordered,
    dropped: candidates.filter((c) => !ordered.includes(c)),
    fromPool: ordered.filter((c) => !candidates.includes(c) && pool.includes(c)),
  };
}

/** Physical intensity: mostly about walking; a full but short-walk day is "moderate". */
export function intensityOf(walkKm: number, walkKmMax: number, load: number, dayTrip: boolean): DayStats["intensity"] {
  const walkShare = walkKmMax > 0 ? walkKm / walkKmMax : 0;
  if (dayTrip || walkShare >= 0.7) return "heavy";
  if (walkShare >= 0.35 || load >= 0.8) return "moderate";
  return "light";
}

function isMuseum(place: PlannerPlace): boolean {
  return place.category === "museum" || place.category === "gallery";
}

/**
 * Turn a day's candidate places into a timed sequence that respects opening hours,
 * the walking budget, meals and rests. Places that do not fit are returned as leftovers.
 */
/** A full day has at least this many stops (half days: half of it) and runs into the late afternoon. */
export const MIN_VISITS_FULL = 4;
export const MIN_VISITS_HALF = 2;
const TOP_UP_RADII_KM = [2.5, 4, 6, 10];
/** How far from the day's stops a food market may be to become its lunch. */
const MARKET_REACH_KM = 2.5;
/** How far the walking / time budgets may stretch to fill a light day (validation allows the same). */
export const RELAX_WALK = 1.5;
export const RELAX_CAPACITY = 1.3;

export function scheduleDay(day: DayPlan, ctx: ScheduleContext): { day: ItineraryDay; leftovers: ScoredPlace[] } {
  const { prefs, budget } = ctx;
  const warnings: Warning[] = [];
  const activities: Activity[] = [];
  const leftovers: ScoredPlace[] = [];
  let seq = 0;
  const nextId = () => `${day.dayIndex}-${++seq}`;

  // Day window.
  let t = budget.dayStart;
  let dayEnd = budget.dayEnd;
  if ((day.kind === "arrival" || day.kind === "arrival_departure") && prefs.dates.arrivalTime) {
    const [h, m] = prefs.dates.arrivalTime.split(":").map(Number);
    const landed = h * 60 + m;
    // Two hours from landing to the hotel, but a night flight still checks in on the same day:
    // past midnight the times would leave the day (and the plan would fail validation).
    t = Math.max(t, Math.min(landed + 120, Math.max(landed, 23 * 60 + 30)));
  }
  if ((day.kind === "departure" || day.kind === "arrival_departure") && prefs.dates.departureTime) {
    const [h, m] = prefs.dates.departureTime.split(":").map(Number);
    dayEnd = Math.min(dayEnd, h * 60 + m - 180);
  }
  if (day.isTransfer) {
    activities.push({
      id: nextId(),
      kind: "hotel_checkout",
      placeId: null,
      startMin: t,
      endMin: t + 45,
      locked: false,
      reasons: [{ code: "hotel_transfer", params: {} }],
      transitFromPrev: null,
      dataQuality: null,
    });
    t += 45;
  }
  // Into or out of a safari park: the morning goes on the road (or a light aircraft); the plan resumes after lunch.
  if (day.lateStart) t = Math.max(t, 13 * 60);
  // Flying into a park at the start of the trip: light aircraft land around midday, not at dawn.
  if (ctx.park && (day.kind === "arrival" || day.kind === "arrival_departure") && !prefs.dates.arrivalTime) t = Math.max(t, 12 * 60);
  if (day.isDayTrip) {
    t += Math.round(day.dayTripMinutes / 2);
    dayEnd -= Math.round(day.dayTripMinutes / 2);
  }
  if (day.kind === "arrival" || day.kind === "arrival_departure") {
    activities.push({
      id: nextId(),
      kind: "hotel_checkin",
      placeId: null,
      startMin: t,
      endMin: t + 30,
      locked: false,
      reasons: [{ code: "half_day_arrival", params: {} }],
      transitFromPrev: null,
      dataQuality: null,
    });
    t += 30;
  }

  // Order of visits.
  const candidates = [...day.candidates];
  let ordered: ScoredPlace[];
  if (ctx.fixedOrder) {
    ordered = candidates;
  } else {
    const order = tourOrder(ctx.base, candidates.map((c) => c.place));
    ordered = order.map((i) => candidates[i]);
    // Wishlist first: a far-away must-see would otherwise come last in the tour and be left over.
    const mustIds = new Set(prefs.mustVisit.map((m) => m.placeId));
    if (mustIds.size) ordered = [...ordered.filter((c) => mustIds.has(c.place.id)), ...ordered.filter((c) => !mustIds.has(c.place.id))];
  }
  // A wished restaurant is a meal, not a morning stop: the first one takes the lunch slot, a second one dinner.
  const wishedMeals = ordered.filter((c) => c.place.category === "food" && prefs.mustVisit.some((m) => m.placeId === c.place.id));
  ordered = ordered.filter((c) => !wishedMeals.includes(c));

  let here: LatLng = ctx.base;
  let walkKm = 0;
  let activeMinutes = 0;
  let transitMinutes = 0;
  let museums = 0;
  let hadLunch = false;
  let sinceRest = 0;
  const capacity = day.capacity;
  const deferred: ScoredPlace[] = [];

  // Breakfast out: a café before the first stop, on days that start in the morning in town (not after a
  // landing, not on a moving day, when breakfast comes before checking out of the hotel).
  if (budget.breakfastMinutes > 0 && !day.isTransfer && t === budget.dayStart) {
    const start = t - 30;
    activities.push({ id: nextId(), kind: "meal", placeId: null, startMin: start, endMin: start + budget.breakfastMinutes, locked: false, reasons: [{ code: "breakfast_time", params: {} }], transitFromPrev: null, dataQuality: null });
    t = start + budget.breakfastMinutes;
  }
  // Food-market lovers: a known food market on (or near) the day's route becomes lunch, like a wished restaurant.
  // (Re-timing a finished day, fixedOrder, keeps its market as lunch but takes none from the pool.)
  if ((prefs.meals ?? defaultMeals).markets && wishedMeals.length === 0 && !ctx.park) {
    const isFoodMarket = (c: ScoredPlace) => c.place.category === "market" && c.place.tags.includes("food") && c.place.iconicity >= 0.45 && opensOnDate(c.place, day.date) !== "closed";
    const stops = ordered.filter((c) => c.place.category !== "market");
    const centre = stops.length ? { lat: stops.reduce((s, c) => s + c.place.lat, 0) / stops.length, lng: stops.reduce((s, c) => s + c.place.lng, 0) / stops.length } : ctx.base;
    // Only a market close to the day's other stops: crossing town for lunch costs the afternoon.
    const own = ordered.find((c) => isFoodMarket(c) && (ctx.fixedOrder || haversineKm(centre, c.place) <= MARKET_REACH_KM));
    const near = own || ctx.fixedOrder ? null : ctx.pool.filter((c) => isFoodMarket(c) && haversineKm(centre, c.place) <= MARKET_REACH_KM).sort((a, b) => haversineKm(centre, a.place) - haversineKm(centre, b.place))[0];
    if (own) ordered = ordered.filter((c) => c !== own);
    if (near) ctx.pool.splice(ctx.pool.indexOf(near), 1);
    const market = own ?? near;
    if (market) wishedMeals.push(market);
  }

  // Relax day: the morning and early afternoon belong to the beach (or the hotel pool), lunch included.
  const relaxDay = isRelaxDay(prefs, day);
  if (relaxDay) {
    const leisureEnd = Math.min(LEISURE_END, dayEnd - 45);
    if (t + 60 <= leisureEnd) {
      const beaches = ctx.beaches ?? [];
      // Mixed trips have a beach day every other day, so rotating by the day index would always land on the same beach.
      const turn = prefs.tripStyle === "mixed" ? day.dayIndex / 2 - 1 : day.dayIndex;
      const beach = beaches.length ? beaches[turn % beaches.length] : null;
      const transit = beach ? travelBetween(here, beach, prefs, ctx.travel) : null;
      const start = t + (transit?.minutes ?? 0);
      activities.push({
        id: nextId(),
        kind: "leisure",
        placeId: beach?.id ?? null,
        startMin: start,
        endMin: Math.max(start + 60, leisureEnd),
        locked: false,
        reasons: [{ code: beach ? "beach_time" : "relax_hotel", params: {} }],
        transitFromPrev: transit,
        dataQuality: beach?.dataQuality ?? null,
      });
      if (beach && transit) {
        here = beach;
        walkKm += walkedKm(transit);
        transitMinutes += transit.minutes;
      }
      t = Math.max(start + 60, leisureEnd) + 30;
      hadLunch = true;
      sinceRest = 0;
    }
  }

  /** Visit a wished restaurant as the meal: at lunch (when `slot` is lunch) or in the evening. */
  const placeMeal = (cand: ScoredPlace, slot: "lunch" | "dinner"): boolean => {
    const place = cand.place;
    const transit = travelBetween(here, place, prefs, ctx.travel);
    const arrive = t + transit.minutes;
    const earliest = slot === "lunch" ? budget.lunchStart : 18 * 60 + 30;
    let start = Math.max(arrive, earliest);
    const latestStart = dayEnd - place.visitMinutes;
    if (start > latestStart) return false;
    const openStart = earliestOpenStart(place, day.date, start, place.visitMinutes, latestStart);
    if (openStart === null) {
      warnings.push({ code: "closed_on_date", severity: "warning", params: { place: place.id }, dayIndex: day.dayIndex, placeId: place.id });
      return false;
    }
    start = openStart;
    activities.push({
      id: nextId(),
      kind: "visit",
      placeId: place.id,
      startMin: start,
      endMin: start + place.visitMinutes,
      locked: ctx.locked?.has(place.id) ?? false,
      reasons: place.category === "market" && !wishedIds.has(place.id) ? [{ code: "market_lunch", params: {} }] : [{ code: "must_visit", params: {} }, { code: "lunch_time", params: {} }],
      transitFromPrev: transit,
      dataQuality: place.dataQuality,
    });
    if (place.dataQuality === "unverified") warnings.push({ code: "unverified_data", severity: "info", params: { place: place.id }, dayIndex: day.dayIndex, placeId: place.id });
    here = place;
    t = start + place.visitMinutes;
    walkKm += walkedKm(transit);
    activeMinutes += transit.minutes;
    transitMinutes += transit.minutes;
    if (slot === "lunch") hadLunch = true;
    sinceRest = 0;
    return true;
  };

  // Filling a light day may stretch the time budget a little, and the walking budget too, except for
  // travellers who asked for little walking for a reason (baby, stroller, 65+, accessibility needs).
  let relax = false;
  const gentle = prefs.party.infants > 0 || prefs.party.stroller || prefs.party.seniors > 0 || prefs.accessibility.length > 0 || prefs.travelers.some((t) => t.needs.includes("lowWalking"));
  const relaxWalk = gentle ? 1 : RELAX_WALK;

  // At most a few places of one kind a day (two squares, one beach...), so the kinds mix across days.
  const kinds = kindCounter();
  const wishedIds = new Set(prefs.mustVisit.map((m) => m.placeId).filter(Boolean));

  const placeVisit = (cand: ScoredPlace, allowDefer: boolean): boolean => {
    const place = cand.place;
    // Lunch is due and the traveller named a restaurant: eat there first, then continue.
    if (wishedMeals.length && !hadLunch && t + travelBetween(here, place, prefs, ctx.travel).minutes >= budget.lunchStart - 15) {
      if (placeMeal(wishedMeals[0], "lunch")) wishedMeals.shift();
    }
    const transit = travelBetween(here, place, prefs, ctx.travel);
    const arrive = t + transit.minutes;
    const walkAfter = walkKm + walkedKm(transit);
    const locked = ctx.locked?.has(place.id) ?? false;

    if (!locked) {
      if ((relaxDay || prefs.tripStyle === "relax") && activities.filter((a) => a.kind === "visit").length >= (relaxDay ? RELAX_MAX_VISITS : RELAX_OUTING_MAX_VISITS)) return false;
      if (walkAfter > budget.walkKmMax * (relax ? relaxWalk : 1)) return false;
      if (activeMinutes + transit.minutes + place.visitMinutes > capacity * (relax ? RELAX_CAPACITY : 1)) return false;
      if (isMuseum(place) && museums >= budget.maxMuseums + (relax ? 1 : 0)) return false;
      if (!ctx.fixedOrder && !wishedIds.has(place.id) && !kinds.fits(place.category)) return false;
    }

    // Lunch before this visit if the window has opened.
    let start = arrive;
    const lunchDue = !hadLunch && arrive >= budget.lunchStart && arrive <= budget.lunchEnd + 30;
    const lunchForced = !hadLunch && arrive + place.visitMinutes > budget.lunchEnd && arrive >= budget.lunchStart - 30;
    let lunchAt: number | null = null;
    if (lunchDue || lunchForced) {
      lunchAt = Math.max(arrive, budget.lunchStart);
      start = lunchAt + budget.lunchMinutes;
    }
    // Rest for kids / seniors.
    let restAt: number | null = null;
    if (budget.restEveryMinutes > 0 && sinceRest + transit.minutes + place.visitMinutes > budget.restEveryMinutes && sinceRest > 45) {
      restAt = start;
      start += budget.restMinutes;
    }

    // Bars and night markets only make sense in the evening: keep them for the end of the day
    // instead of jumping the clock to 17:00 and losing the afternoon.
    const wantedStart = start;
    if (place.category === "nightlife") start = Math.max(start, 17 * 60);
    if (start > wantedStart + 75 && allowDefer && !locked) {
      deferred.push(cand);
      return true; // handled later
    }

    const latestStart = dayEnd - place.visitMinutes;
    if (start > latestStart && !locked) return false;
    let openStart = earliestOpenStart(place, day.date, start, place.visitMinutes, latestStart);
    if (openStart === null) {
      if (!locked) {
        warnings.push({ code: "closed_on_date", severity: "warning", params: { place: place.id }, dayIndex: day.dayIndex, placeId: place.id });
        return false;
      }
      // A pinned visit (locked by the traveller, or kept while re-timing with real travel times) is never
      // dropped: it stays where the timeline puts it, and the day says it runs late.
      openStart = start;
      warnings.push({ code: "day_too_full", severity: "warning", params: { late: place.id }, dayIndex: day.dayIndex, placeId: place.id });
    }
    if (openStart > start + 75 && allowDefer && !locked) {
      deferred.push(cand);
      return true; // handled later
    }
    start = openStart;

    if (lunchAt !== null) {
      activities.push({ id: nextId(), kind: "meal", placeId: null, startMin: lunchAt, endMin: lunchAt + budget.lunchMinutes, locked: false, reasons: [{ code: (prefs.meals ?? defaultMeals).main === "dinner" ? "quick_lunch" : "lunch_time", params: {} }], transitFromPrev: null, dataQuality: null });
      hadLunch = true;
      sinceRest = 0;
    }
    if (restAt !== null) {
      activities.push({ id: nextId(), kind: "rest", placeId: null, startMin: restAt, endMin: restAt + budget.restMinutes, locked: false, reasons: [{ code: "rest_break", params: {} }], transitFromPrev: null, dataQuality: null });
      sinceRest = 0;
    }

    const isFirstVisit = !activities.some((a) => a.kind === "visit");
    activities.push({
      id: nextId(),
      kind: "visit",
      placeId: place.id,
      startMin: start,
      endMin: start + place.visitMinutes,
      locked,
      reasons: reasonsFor(place, transit, isFirstVisit, day, prefs, start, activities.filter((a) => a.kind === "visit").length, ctx.park),
      transitFromPrev: transit,
      dataQuality: place.dataQuality,
    });
    if (place.dataQuality === "unverified") {
      warnings.push({ code: "unverified_data", severity: "info", params: { place: place.id }, dayIndex: day.dayIndex, placeId: place.id });
    }
    if (place.requiresAdvanceBooking) {
      warnings.push({ code: "advance_booking_needed", severity: "info", params: { place: place.id }, dayIndex: day.dayIndex, placeId: place.id });
    }
    here = place;
    t = start + place.visitMinutes;
    walkKm = walkAfter;
    activeMinutes += transit.minutes + place.visitMinutes;
    transitMinutes += transit.minutes;
    sinceRest += transit.minutes + place.visitMinutes;
    if (isMuseum(place)) museums += 1;
    kinds.add(place.category);
    return true;
  };

  // A safari park day is shaped by the light, not by walking order: one dawn drive, something for the
  // middle of the day, one late-afternoon drive. All of them leave from the lodge.
  if (ctx.park && !ctx.fixedOrder) {
    const parkDay = parkDayOrder(ordered, ctx.pool, day, t);
    ordered = parkDay.ordered;
    leftovers.push(...parkDay.dropped);
    for (const c of parkDay.fromPool) ctx.pool.splice(ctx.pool.indexOf(c), 1);
  }
  for (const cand of ordered) {
    if (!placeVisit(cand, !ctx.park)) leftovers.push(cand);
  }
  for (const cand of deferred) {
    if (!placeVisit(cand, false)) leftovers.push(cand);
  }
  // Wished restaurants not yet eaten at: a late lunch, then dinner; anything left is retried another day.
  while (wishedMeals.length) {
    const cand = wishedMeals.shift()!;
    // A market missed at lunch is not a dinner (most close by then): it waits for another day.
    const market = cand.place.category === "market" && !wishedIds.has(cand.place.id);
    if (market && hadLunch) leftovers.push(cand);
    else if (!placeMeal(cand, hadLunch ? "dinner" : "lunch")) leftovers.push(cand);
  }

  // A day is full when it has enough stops and runs into the late afternoon. Until then, top up
  // from the pool: nearest first, then wider and wider, with the limits relaxed a little.
  // (Arrival / departure days get half the target; a day that starts after it ends stays empty.)
  if (!ctx.fixedOrder && !ctx.park) {
    const minVisits = relaxDay ? (day.kind === "full" ? 1 : 0) : prefs.tripStyle === "relax" ? 3 : day.kind === "full" ? MIN_VISITS_FULL : MIN_VISITS_HALF;
    const lastEnd = () => Math.max(0, ...activities.filter((a) => a.kind === "visit").map((a) => a.endMin));
    const isFull = () => activities.filter((a) => a.kind === "visit").length >= minVisits && (lastEnd() >= dayEnd - 90 || activeMinutes >= capacity * 0.85);
    const startedTooLateForVisits = t >= dayEnd - 45;
    if (!isFull() && !startedTooLateForVisits) {
      const used = new Set(activities.map((a) => a.placeId));
      for (const radiusKm of TOP_UP_RADII_KM) {
        relax = radiusKm > TOP_UP_RADII_KM[0];
        const nearby = ctx.pool
          .filter((c) => !used.has(c.place.id) && haversineKm(here, c.place) <= radiusKm && opensOnDate(c.place, day.date) !== "closed")
          .sort((a, b) => b.score - a.score || haversineKm(here, a.place) - haversineKm(here, b.place));
        for (const cand of nearby) {
          if (isFull()) break;
          if (placeVisit(cand, false)) {
            used.add(cand.place.id);
            const idx = ctx.pool.indexOf(cand);
            if (idx >= 0) ctx.pool.splice(idx, 1);
          }
        }
        if (isFull()) break;
      }
      relax = false;
    }
  }

  activities.sort((a, b) => a.startMin - b.startMin);
  // An outing day inside a beach holiday says so on every stop.
  if (prefs.tripStyle === "relax" && !relaxDay) for (const a of activities) if (a.kind === "visit") a.reasons.unshift({ code: "excursion_day", params: {} });
  const visits = activities.filter((a) => a.kind === "visit").length;
  // A day that starts after it ends (late arrival) is not "too light": there was no time.
  const startedTooLate = activities.length > 0 && Math.min(...activities.map((a) => a.startMin)) >= dayEnd - 60;
  const hasLeisure = activities.some((a) => a.kind === "leisure");
  if (visits === 0 && capacity > 0 && !startedTooLate && !hasLeisure) {
    warnings.push({ code: "day_too_light", severity: "warning", params: {}, dayIndex: day.dayIndex });
  }

  // Rain plan: indoor places from today's clusters or the pool that are not scheduled.
  const scheduled = new Set(activities.map((a) => a.placeId));
  const rainPlan = [...leftovers, ...ctx.pool]
    .filter((c) => c.place.indoor && !scheduled.has(c.place.id) && haversineKm(ctx.base, c.place) <= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((c) => c.place.id);

  const outdoor = activities.filter((a) => a.kind === "visit").map((a) => day.candidates.concat(ctx.pool).find((c) => c.place.id === a.placeId)?.place.indoor === false);
  const stats: DayStats = {
    walkKm: Math.round(walkKm * 10) / 10,
    activeMinutes,
    transitMinutes,
    load: capacity ? Math.round((activeMinutes / capacity) * 100) / 100 : 0,
    intensity: intensityOf(walkKm, budget.walkKmMax, capacity ? activeMinutes / capacity : 0, day.isDayTrip),
    museums,
    outdoorShare: outdoor.length ? outdoor.filter(Boolean).length / outdoor.length : 0,
    elevationM: null,
  };

  return {
    day: {
      index: day.dayIndex,
      date: day.date,
      kind: day.kind,
      stayId: day.stayId,
      citySlug: day.citySlug,
      clusterIds: day.clusterIds,
      theme: relaxDay ? "relax" : day.theme,
      activities,
      ...(day.isDayTrip && day.dayTripMinutes > 0 ? { dayTrip: { minutesEachWay: Math.round(day.dayTripMinutes / 2), long: Boolean(day.longDayTrip) } } : {}),
      rainPlan,
      stats,
      warnings,
    },
    leftovers,
  };
}
