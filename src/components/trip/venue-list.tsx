"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Clock, ExternalLink, MapPin } from "lucide-react";
import type { Venue } from "@/lib/nearby/schema";
import { placeSearchUrl } from "@/lib/trip/google-maps";
import { hoursText } from "@/lib/trip/hours-text";
import { cuisineText } from "@/lib/i18n/cuisines";
import { useDistance } from "@/lib/units/use-distance";
import { cn } from "@/lib/utils";

type Hint = Venue["hints"][number];
/** Hints that say something to everyone; the others only to travellers they concern. */
const ALWAYS: Hint[] = ["outdoor", "live_music", "wine"];
const HintsContext = createContext<ReadonlySet<Hint>>(new Set(ALWAYS));

/**
 * Which venue hints a trip shows: "wheelchair accessible" when a traveller needs it, "family
 * friendly" when children come along, "vegetarian option" for vegetarians: shown on every
 * other venue to everyone, they were noise.
 */
export function VenueHintsProvider({ wheelchair, family, vegetarian, children }: { wheelchair: boolean; family: boolean; vegetarian: boolean; children: ReactNode }) {
  const value = useMemo(() => {
    const set = new Set<Hint>(ALWAYS);
    if (wheelchair) set.add("wheelchair");
    if (family) set.add("family");
    if (vegetarian) set.add("vegetarian");
    return set;
  }, [wheelchair, family, vegetarian]);
  return <HintsContext.Provider value={value}>{children}</HintsContext.Provider>;
}

/**
 * Real venues from OpenStreetMap: name, kind, cuisine, distance, opening hours
 * and website when OSM has them, plus a map link. Nothing is rated or invented;
 * the caption says where the data comes from.
 */
export function VenueList({ venues, className, compact = false }: { venues: Venue[]; className?: string; compact?: boolean }) {
  const t = useTranslations("plan.nearby");
  const locale = useLocale();
  const distance = useDistance();
  const shown = useContext(HintsContext);
  if (venues.length === 0) return null;
  const words = { closed: t("hoursClosed"), holidays: t("hoursHolidays") };
  return (
    <ul className={cn("space-y-1.5", className)}>
      {venues.map((v) => {
        // Meal lists (compact) keep only the diet mark: that is what a vegetarian scans them for.
        const hints = v.hints.filter((h) => shown.has(h) && (!compact || h === "vegetarian"));
        // "Café · café" says nothing: the cuisine only when it adds to the kind.
        const kindText = t(`kinds.${v.kind}`);
        const cuisine = v.cuisine ? cuisineText(v.cuisine, locale) : "";
        return (
          <li key={v.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <a
              href={placeSearchUrl(v.name, v.lat, v.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
              onClick={(e) => e.stopPropagation()}
              title={t("openMap")}
            >
              <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              {v.name}
            </a>
            <span className="text-xs text-muted-foreground">
              {kindText}
              {cuisine && cuisine !== kindText && ` · ${cuisine}`}
              {v.band && ` · ${t(`bands.${v.band}`)}`}
              {` · ${distance(v.distanceM / 1000)}`}
            </span>
            {!compact && v.openingHours && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={t("hours")}>
                <Clock className="size-3 shrink-0" aria-hidden />
                <bdi>{hoursText(v.openingHours, locale, words)}</bdi>
              </span>
            )}
            {v.note && <VenueNote text={v.note} />}
            {hints.length > 0 && <span className="text-xs text-muted-foreground">{hints.map((h) => t(`hints.${h}`)).join(" · ")}</span>}
            {v.website && (
              <a href={v.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
                <ExternalLink className="size-3" aria-hidden />
                {t("website")}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The guide's description, one line until tapped: the list stays scannable, the detail is one tap away. */
function VenueNote({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setOpen((o) => !o);
      }}
      aria-expanded={open}
      className={cn("basis-full cursor-pointer text-start text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50", !open && "line-clamp-1")}
      dir="ltr"
      lang="en"
    >
      {text}
    </button>
  );
}
