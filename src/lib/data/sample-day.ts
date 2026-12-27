import "server-only";
import { listTemplates } from "@/lib/templates/server";
import { placeImage, type WikiImage } from "@/lib/images";

export type SampleItem = {
  time: string;
  name: string;
  image: WikiImage | null;
  /** How it is reached from the previous stop shown (null for the first one). */
  transit: { mode: string; minutes: number } | null;
};

export type SampleDay = {
  templateId: string;
  dayNumber: number;
  city: string;
  walkKm: number | null;
  family: boolean;
  items: SampleItem[];
};

const SHOWN = 4;

const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

type Candidate = { templateId: string; dayIndex: number; start: number; images: number };

let candidates: Candidate[] | undefined;

/**
 * One full day per ready-made plan: the four stops in a row with the most photos.
 * Consecutive stops, so "12 min walk" really is from the stop shown above it.
 */
function listCandidates(): Candidate[] {
  if (candidates) return candidates;
  candidates = [];
  for (const tpl of listTemplates()) {
    let best: Candidate | null = null;
    for (const day of tpl.plan.itinerary.days) {
      if (day.kind !== "full") continue;
      const stops = day.activities.filter((a) => a.placeId && tpl.plan.places[a.placeId]);
      for (let s = 0; s + SHOWN <= stops.length; s++) {
        const images = stops.slice(s, s + SHOWN).filter((a) => placeImage(tpl.plan.places[a.placeId!], "en")).length;
        if (!best || images > best.images) best = { templateId: tpl.id, dayIndex: day.index, start: s, images };
      }
    }
    if (best && best.images >= SHOWN - 1) candidates.push(best);
  }
  return candidates;
}

/** Days since 1970 on the Israeli calendar, so the sample turns over at local midnight. */
function dayNumber(date: Date): number {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(date);
  return Math.floor(Date.parse(`${ymd}T00:00:00Z`) / 86_400_000);
}

/** The home page's sample day: a real day from a ready-made plan, a different one each day. */
export function sampleDay(date: Date, locale: string): SampleDay | null {
  const list = listCandidates();
  if (!list.length) return null;
  const pick = list[dayNumber(date) % list.length];
  const tpl = listTemplates().find((t) => t.id === pick.templateId)!;
  const day = tpl.plan.itinerary.days.find((d) => d.index === pick.dayIndex)!;
  const stops = day.activities.filter((a) => a.placeId && tpl.plan.places[a.placeId]).slice(pick.start, pick.start + SHOWN);
  const city = tpl.plan.cities.find((c) => c.slug === day.citySlug);
  const party = tpl.preferences.party;
  return {
    templateId: tpl.id,
    dayNumber: day.index + 1,
    city: city ? (city.names as Record<string, string>)[locale] ?? city.names.en : day.citySlug,
    walkKm: day.stats?.walkKm ?? null,
    family: party.childrenAges.length > 0 || party.infants > 0,
    items: stops.map((a, i) => {
      const place = tpl.plan.places[a.placeId!];
      const names = place.names as Record<string, string | undefined>;
      return {
        time: hhmm(a.startMin),
        name: names[locale] ?? names.en ?? place.nameLocal ?? a.placeId!,
        image: placeImage(place, locale),
        transit: i > 0 && a.transitFromPrev ? { mode: a.transitFromPrev.mode, minutes: a.transitFromPrev.minutes } : null,
      };
    }),
  };
}
