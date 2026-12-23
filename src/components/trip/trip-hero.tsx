"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { wikiThumb, type WikiImage } from "@/lib/images";
import { tripEndDate, type TripPreferences } from "@/lib/planner/types";
import type { WizardContext } from "@/components/wizard/step-props";

type CityInfo = { slug: string; names: Record<string, string | undefined>; image?: WikiImage | null };

/**
 * The top of a trip: the first chosen city's photo, full width, with the places, dates and party
 * written over it. Photos and names come from /api/cities (the same catalogue the wizard uses);
 * until they arrive, or when a place has no photo, the band is the night-sea gradient.
 */
export function TripHero({ prefs, ctx, badge }: { prefs: TripPreferences; ctx: WizardContext; badge?: React.ReactNode }) {
  const t = useTranslations("trip.hero");
  const format = useFormatter();
  const [cities, setCities] = useState<Record<string, CityInfo[]>>({});
  const codes = prefs.destinations.map((d) => d.countryCode).slice(0, 4);
  const codesKey = codes.join(",");

  useEffect(() => {
    const controller = new AbortController();
    for (const code of codesKey.split(",").filter(Boolean)) {
      fetch(`/api/cities?country=${code}&locale=${ctx.locale}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { cities?: CityInfo[] } | null) => {
          if (data?.cities) setCities((prev) => ({ ...prev, [code]: data.cities! }));
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, [codesKey, ctx.locale]);

  const countryName = (code: string) => ctx.countries.find((c) => c.code === code)?.name ?? code;
  const cityName = (code: string, slug: string) => {
    const custom = prefs.destinations.find((d) => d.countryCode === code)?.customCities?.find((c) => c.slug === slug);
    const known = cities[code]?.find((c) => c.slug === slug) ?? custom;
    const name = known?.names[ctx.locale] ?? known?.names.en ?? ctx.cities[code]?.find((c) => c.slug === slug)?.name;
    return name?.replace(/\s*\([^)]*\)\s*$/, "");
  };

  const placeNames = prefs.destinations.flatMap((d) => (d.cities.length ? d.cities.map((s) => cityName(d.countryCode, s)).filter(Boolean) : [countryName(d.countryCode)])) as string[];
  const title = placeNames.length > 3 ? `${placeNames.slice(0, 3).join(" · ")} +${placeNames.length - 3}` : placeNames.join(" · ");
  const countries = prefs.destinations.map((d) => countryName(d.countryCode)).join(" · ");

  let image: WikiImage | null = null;
  for (const d of prefs.destinations) {
    const list = cities[d.countryCode] ?? [];
    const pick = (d.cities.length ? d.cities.map((s) => list.find((c) => c.slug === s)) : list).find((c) => c?.image);
    if (pick?.image) {
      image = pick.image;
      break;
    }
  }

  const start = new Date(`${prefs.dates.start}T00:00:00Z`);
  const end = new Date(`${tripEndDate(prefs.dates)}T00:00:00Z`);
  const range = format.dateTimeRange(start, end, { day: "numeric", month: "short", timeZone: "UTC" });
  const people = prefs.party.adults + prefs.party.childrenAges.length + prefs.party.infants;

  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-ink text-white shadow-lift">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Wikimedia thumbnails are pre-sized
        <img
          // Anonymous CORS fetch: Wikimedia's cookies are neither sent nor stored.
          crossOrigin="anonymous"
          src={wikiThumb(image.url, 1280)}
          srcSet={[960, 1280, 1920].map((w) => `${wikiThumb(image!.url, w)} ${w}w`).join(", ")}
          sizes="(max-width: 768px) 100vw, 768px"
          alt=""
          className="absolute inset-0 -z-20 size-full object-cover animate-in fade-in-0 duration-700"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_15%_0%,oklch(0.62_0.2_32/0.55),transparent_55%),radial-gradient(circle_at_100%_100%,oklch(0.78_0.15_70/0.4),transparent_50%)]" />
      )}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/90 via-ink/40 to-ink/10" />
      <div className="flex min-h-56 flex-col justify-end gap-3 p-6 sm:min-h-64 sm:p-8">
        {badge && <div className="absolute top-4 end-4">{badge}</div>}
        <p className="flex items-center gap-1.5 text-sm font-medium text-white/80">
          <MapPin className="size-4 text-sunset" aria-hidden />
          {countries}
        </p>
        <h1 className="display text-balance text-4xl sm:text-5xl">{title || t("fallbackTitle")}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1">
            <CalendarDays className="size-4" aria-hidden />
            {t("days", { count: prefs.dates.days })} · {range}
          </span>
          <span className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1">
            <Users className="size-4" aria-hidden />
            {t("travellers", { count: people })}
          </span>
        </div>
      </div>
    </section>
  );
}
