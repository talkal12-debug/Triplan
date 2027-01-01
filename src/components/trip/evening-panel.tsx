"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCalendarFormat } from "@/lib/i18n/use-calendar-format";
import { CalendarDays, ExternalLink, Moon, Ticket, Utensils } from "lucide-react";
import type { Evening } from "@/lib/nearby/schema";
import { placeSearchUrl } from "@/lib/trip/google-maps";
import { AffiliateLinks } from "./affiliate-links";
import { VenueList } from "./venue-list";
import { VenueSource } from "./venue-source";

/**
 * The evening of a day (milestone 11): dinner near the hotel, venues for the
 * traveller's evening style, real events on that date when an events provider
 * is configured, and search links otherwise. "none" shows dinner only.
 */
export function EveningPanel({ evening, date, cityLabel }: { evening: Evening; date: string; cityLabel: string }) {
  const t = useTranslations("plan.evening");
  const tn = useTranslations("plan.nearby");
  const format = useFormatter();
  const fmtDate = useCalendarFormat();
  const style = evening.style;
  // The "for you" mark only says something when some events are not for you.
  const markPreferred = evening.events.some((e) => e.preferred) && evening.events.some((e) => !e.preferred);
  const mapsQuery = style === "nightlife" ? t("mapsNightlife") : style === "culture" ? t("mapsCulture") : t("mapsQuiet");
  return (
    <section className="space-y-3 rounded-md border border-dashed bg-card/60 p-4" data-testid="evening" aria-label={t("title")}>
      <div className="flex flex-wrap items-center gap-2">
        <Moon className="size-4 text-primary" aria-hidden />
        <h3 className="font-semibold">{t("title")}</h3>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t(`styles.${style}`)}</span>
        {/* Venues are searched around the city centre, not the hotel (the traveller may not have one yet). */}
        <p className="basis-full text-xs text-muted-foreground">{t("distanceFrom")}</p>
      </div>

      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Utensils className="size-3.5" aria-hidden />
          {t(evening.lightDinner ? "lightDinner" : "dinner")}
        </p>
        {evening.dinner.length > 0 ? <VenueList venues={evening.dinner} className="mt-1" compact /> : <p className="mt-1 text-xs text-muted-foreground">{tn("noDining")}</p>}
        <a
          href={placeSearchUrl(`${tn("mapsQuery")} ${cityLabel}`, evening.center.lat, evening.center.lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          <ExternalLink className="size-3" aria-hidden />
          {tn("searchMaps")}
        </a>
      </div>

      {style !== "none" && (
        <div>
          <p className="text-sm font-semibold text-foreground">{t(`venuesTitle.${style}`)}</p>
          {evening.venues.length > 0 ? <VenueList venues={evening.venues} className="mt-1" /> : <p className="mt-1 text-xs text-muted-foreground">{t("noVenues")}</p>}
          <a
            href={placeSearchUrl(`${mapsQuery} ${cityLabel}`, evening.center.lat, evening.center.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            <ExternalLink className="size-3" aria-hidden />
            {t("searchMapsVenues")}
          </a>
          <VenueSource venues={[...evening.dinner, ...evening.venues]} />
        </div>
      )}

      {style !== "none" && (
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <CalendarDays className="size-3.5" aria-hidden />
            {t("events", { date: fmtDate(date, { day: "numeric", month: "short" }) })}
          </p>
          {evening.events.length > 0 ? (
            <ul className="mt-1 space-y-1">
              {evening.events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-medium">{e.name}</span>
                  {markPreferred && e.preferred && <span className="rounded-sm border border-sunset/60 px-1.5 py-0.5 text-[11px] leading-none">{t("preferred")}</span>}
                  <span className="text-xs text-muted-foreground">
                    {e.start.length > 10 && `${e.start.slice(11, 16)} · `}
                    {e.venue && `${e.venue} · `}
                    {e.category}
                    {e.priceMin != null && e.currency && ` · ${t("price", { price: format.number(e.priceMin, { style: "currency", currency: e.currency, maximumFractionDigits: 0 }) })}`}
                  </span>
                  <a href={e.url} target="_blank" rel="noopener noreferrer sponsored" className="inline-flex items-center gap-1 rounded-full border border-primary/40 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/10">
                    <Ticket className="size-3" aria-hidden />
                    {t("buy")}
                  </a>
                </li>
              ))}
              <li className="text-[11px] text-muted-foreground">{t("eventsSource", { source: evening.eventsSource ?? "" })}</li>
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">{evening.eventsSource ? t("noEvents") : t("eventsNeedKey")}</p>
          )}
          {evening.links.length > 0 && <AffiliateLinks links={evening.links} label={t("links")} size="xs" className="mt-1.5" about />}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">{tn("osmNote")}</p>
    </section>
  );
}
