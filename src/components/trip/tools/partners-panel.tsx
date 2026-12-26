"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Car, Map, MapPin, Moon, Star, UsersRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/wizard/controls";
import { useCalendarFormat } from "@/lib/i18n/use-calendar-format";
import type { GuestTrip } from "@/lib/guest/trips";

type Leg = { countryCode: string; citySlug: string; start: string; end: string; names: Record<string, string> };

/** The trip as city legs (consecutive days in one city), from the built plan. */
function legsOf(trip: GuestTrip): Leg[] {
  const plan = trip.plan;
  if (!plan) return [];
  const legs: Leg[] = [];
  for (const d of plan.itinerary.days) {
    const stay = plan.itinerary.stays.find((s) => s.id === d.stayId);
    const country = stay?.countryCode ?? trip.preferences.destinations[0]?.countryCode ?? "";
    const last = legs[legs.length - 1];
    if (last && last.citySlug === d.citySlug) last.end = d.date;
    else {
      const city = plan.cities.find((c) => c.slug === d.citySlug);
      legs.push({ countryCode: country, citySlug: d.citySlug, start: d.date, end: d.date, names: (city?.names as Record<string, string>) ?? { en: d.citySlug } });
    }
  }
  return legs;
}

function href(q: Record<string, string | null | undefined>) {
  const query = Object.fromEntries(Object.entries(q).filter(([, v]) => v)) as Record<string, string>;
  return { pathname: "/partners/new", query };
}

/**
 * "Find a travel partner" from inside a trip: for the whole trip, one city, one activity,
 * sharing a car, or an evening / Shabbat. Each button opens the post form already filled in.
 */
export function PartnersPanel({ trip }: { trip: GuestTrip }) {
  const t = useTranslations("tools.partners");
  const locale = useLocale();
  const fmt = useCalendarFormat();
  const legs = useMemo(() => legsOf(trip), [trip]);
  const [count, setCount] = useState<number | null>(null);
  const [activity, setActivity] = useState("");

  const first = legs[0];
  const last = legs[legs.length - 1];
  const activities = useMemo(() => {
    const plan = trip.plan;
    if (!plan) return [];
    const seen = new Set<string>();
    const out: { id: string; date: string; citySlug: string; names: Record<string, string> }[] = [];
    for (const d of plan.itinerary.days)
      for (const a of d.activities) {
        if (a.kind !== "visit" || !a.placeId || seen.has(a.placeId)) continue;
        const place = plan.places[a.placeId];
        if (!place) continue;
        seen.add(a.placeId);
        out.push({ id: a.placeId, date: d.date, citySlug: d.citySlug, names: place.names as Record<string, string> });
      }
    return out;
  }, [trip]);

  useEffect(() => {
    if (!first || !last) return;
    void fetch(`/api/partners/count?${new URLSearchParams({ country: first.countryCode, from: first.start, to: last.end })}`)
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((j: { count?: number }) => setCount(j.count ?? 0))
      .catch(() => setCount(null));
  }, [first, last]);

  if (!first || !last) return <p className="text-sm text-muted-foreground">{t("noPlan")}</p>;

  const name = (names: Record<string, string>) => names[locale] ?? names.en ?? "";
  const range = (a: string, b: string) => (a === b ? fmt(a, { day: "numeric", month: "short" }) : `${fmt(a, { day: "numeric", month: "short" })} – ${fmt(b, { day: "numeric", month: "short" })}`);
  const placeOf = (id: string) => activities.find((a) => a.id === id);
  const chosen = placeOf(activity);
  const chosenLeg = chosen ? legs.find((l) => l.citySlug === chosen.citySlug) : undefined;
  const hasCar = trip.preferences.transport.car > 0;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {count !== null && count > 0 && (
        <p className="rounded-md bg-primary/10 p-3 text-sm">
          {t("count", { count })}{" "}
          <Link href="/partners" className="font-medium text-primary underline underline-offset-2">
            {t("seeBoard")}
          </Link>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={href({ kind: "trip", country: first.countryCode, from: first.start, to: last.end, trip: trip.id })}>
            <Map aria-hidden />
            {t("wholeTrip")}
          </Link>
        </Button>
        {hasCar && (
          <Button asChild variant="outline">
            <Link href={href({ kind: "costs", cost: "car", country: first.countryCode, city: first.citySlug, from: first.start, to: last.end, trip: trip.id })}>
              <Car aria-hidden />
              {t("car")}
            </Link>
          </Button>
        )}
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t("byCity")}</h3>
        <ul className="space-y-2">
          {legs.map((l) => (
            <li key={`${l.citySlug}-${l.start}`} className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-3 text-sm">
              <MapPin className="size-4 text-muted-foreground" aria-hidden />
              <span className="font-medium">{name(l.names)}</span>
              <span className="text-muted-foreground">{range(l.start, l.end)}</span>
              <span className="ms-auto flex flex-wrap gap-1">
                <Button asChild size="sm" variant="outline">
                  <Link href={href({ kind: "leg", country: l.countryCode, city: l.citySlug, from: l.start, to: l.end, trip: trip.id })}>
                    <UsersRound aria-hidden />
                    {t("leg")}
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link href={href({ kind: "meetup", country: l.countryCode, city: l.citySlug, from: l.start, trip: trip.id })}>
                    <Moon aria-hidden />
                    {t("evening")}
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link href={href({ kind: "shabbat", country: l.countryCode, city: l.citySlug, from: l.start, trip: trip.id })}>
                    <Star aria-hidden />
                    {t("shabbat")}
                  </Link>
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {activities.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{t("byActivity")}</h3>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-56 flex-1 space-y-1 text-sm">
              <span className="sr-only">{t("chooseActivity")}</span>
              <select className={inputClass} value={activity} onChange={(e) => setActivity(e.target.value)}>
                <option value="">{t("chooseActivity")}</option>
                {activities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {name(a.names)} · {fmt(a.date, { day: "numeric", month: "short" })}
                  </option>
                ))}
              </select>
            </label>
            {chosen && chosenLeg ? (
              <Button asChild variant="outline">
                <Link href={href({ kind: "activity", country: chosenLeg.countryCode, city: chosen.citySlug, from: chosen.date, to: chosen.date, place: chosen.id, placeNames: JSON.stringify(chosen.names), trip: trip.id })}>
                  {t("activity")}
                </Link>
              </Button>
            ) : (
              <Button variant="outline" disabled>
                {t("activity")}
              </Button>
            )}
          </div>
        </section>
      )}
      <p className="text-xs text-muted-foreground">{t("privacy")}</p>
    </div>
  );
}
