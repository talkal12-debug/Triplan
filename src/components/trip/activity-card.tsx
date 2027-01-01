"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCalendarFormat } from "@/lib/i18n/use-calendar-format";
import { ArrowLeftRight, Bike, Bus, Car, Coffee, Footprints, GripVertical, History, Hotel, Lock, LockOpen, MoreHorizontal, Trash2, Utensils, CalendarArrowDown, HelpCircle, Umbrella } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Activity, Reason } from "@/lib/planner/itinerary";
import type { GuestPlan } from "@/lib/guest/trips";
import type { Locale } from "@/lib/i18n/locales";
import { hhmm, placeLabel, shortPlaceLabel, googleTranslateUrl, placeSummary } from "@/lib/guest/plan-helpers";
import { cn } from "@/lib/utils";
import { AffiliateLinks } from "./affiliate-links";
import { VoteBar } from "./vote-bar";
import { DiningSuggestions } from "./dining-suggestions";
import { seniorText } from "@/lib/data/senior-discounts";
import { placeImage } from "@/lib/images";
import { Photo } from "@/components/photo";

/** Reasons that are caveats about the data, not reasons to go: shown under "why?" only. */
const CAVEATS = new Set(["unverified_hours"]);

const transitIcons = { walk: Footprints, transit: Bus, car: Car, bike: Bike } as const;

export type ActivityActions = {
  onSwap: (activityId: string) => void;
  onLock: (activityId: string) => void;
  onRemove: (activityId: string) => void;
  onMove: (activityId: string, toDay: number) => void;
  /** "Already visited": remove from this plan and remember it for future trips. */
  onVisited?: (activityId: string) => void;
};

type Props = {
  plan: GuestPlan;
  dayIndex: number;
  activity: Activity;
  index: number;
  selected: boolean;
  onSelect: (id: string | null) => void;
  actions?: ActivityActions;
  reasonText: (r: Reason) => string;
  /** dnd-kit handle props, when the card is sortable */
  dragHandle?: React.HTMLAttributes<HTMLButtonElement> & { ref?: (el: HTMLElement | null) => void };
  compact?: boolean;
  /** Sortable wrapper ref and transform: set on the <li> itself so the <ol> holds only list items. */
  itemRef?: (el: HTMLLIElement | null) => void;
  itemStyle?: React.CSSProperties;
};

export function ActivityCard({ plan, dayIndex, activity: a, index, selected, onSelect, actions, reasonText, dragHandle, compact, itemRef, itemStyle }: Props) {
  const t = useTranslations("plan");
  const fmtDate = useCalendarFormat();
  const locale = useLocale() as Locale;
  const place = a.placeId ? plan.places[a.placeId] : undefined;
  const isVisit = a.kind === "visit";
  const isLeisure = a.kind === "leisure";
  const [why, setWhy] = useState(false);
  const mealCode = a.kind === "meal" ? a.reasons[0]?.code : undefined;
  const name = isVisit
    ? placeLabel(place, locale, a.placeId ?? "")
    : isLeisure && place
      ? t("activity.leisureAt", { place: placeLabel(place, locale, a.placeId ?? "") })
      : mealCode === "breakfast_time"
        ? t("activity.breakfast")
        : mealCode === "quick_lunch"
          ? t("activity.quickLunch")
          : t(`activity.${a.kind}` as never);
  const Transit = a.transitFromPrev ? transitIcons[a.transitFromPrev.mode] : null;
  // "Walk 12 min from <the stop before>": a time with no starting point left testers guessing.
  const fromPlace = (() => {
    if (!a.transitFromPrev) return undefined;
    const acts = plan.itinerary.days[dayIndex]?.activities ?? [];
    const i = acts.findIndex((x) => x.id === a.id);
    const prev = acts.slice(0, Math.max(0, i)).reverse().find((x) => x.placeId && plan.places[x.placeId]);
    return prev?.placeId ? shortPlaceLabel(plan.places[prev.placeId], locale) : undefined;
  })();
  const Icon = a.kind === "meal" ? Utensils : a.kind === "rest" ? Coffee : isLeisure ? Umbrella : Hotel;
  const summary = placeSummary(place, locale);
  const photo = (isVisit || isLeisure) && !compact ? placeImage(place, locale) : null;
  const tc = useTranslations("common");

  return (
    <li ref={itemRef} style={itemStyle} className="relative">
      {a.transitFromPrev && Transit && (
        <p className="mb-1 flex items-center gap-1.5 ps-2 text-xs text-muted-foreground">
          <Transit className="size-3.5" aria-hidden />
          {fromPlace
            ? t("transitFrom", { transit: t(`transit.${a.transitFromPrev.mode}`, { minutes: a.transitFromPrev.minutes }), place: fromPlace })
            : t(`transit.${a.transitFromPrev.mode}`, { minutes: a.transitFromPrev.minutes })}
          {a.transitFromPrev.estimated && <span>({t("estimated")})</span>}
        </p>
      )}
      <div
        onClick={() => isVisit && onSelect(selected ? null : a.id)}
        className={cn(
          "flex gap-2 rounded-md border-2 bg-card p-3 transition-colors",
          isVisit && "cursor-pointer hover:border-primary/40",
          selected ? "border-primary bg-primary/5" : "border-border",
          !isVisit && "border-dashed bg-muted/30",
        )}
      >
        {dragHandle && isVisit && (
          <button
            type="button"
            aria-label={t("dragHandle", { name })}
            className="grid size-9 shrink-0 cursor-grab touch-none place-items-center self-center rounded-full text-muted-foreground hover:bg-muted active:cursor-grabbing outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={(e) => e.stopPropagation()}
            {...dragHandle}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>
        )}
        {isVisit && (
          <span className="grid size-7 shrink-0 place-items-center self-start rounded-full bg-primary text-xs font-semibold text-primary-foreground" aria-hidden>
            {index + 1}
          </span>
        )}
        {!isVisit && <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />}
        {photo && <Photo image={photo} alt={name} width={240} className="hidden size-24 shrink-0 self-start rounded-sm sm:block" credit={tc("photoCredit")} />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <time className="text-sm tabular-nums text-muted-foreground" dir="ltr">
              {hhmm(a.startMin)}–{hhmm(a.endMin)}
            </time>
            <span className={cn("font-medium", !isVisit && "text-muted-foreground")}>{name}</span>
            {a.locked && (
              <Badge variant="outline" className="gap-1 text-[10px]">
                <Lock className="size-3" aria-hidden />
                {t("locked")}
              </Badge>
            )}
          </div>
          {isVisit && !compact && a.placeId && plan.extras?.seniors?.places[a.placeId] && (
            <p className="mt-1 text-xs" data-testid="senior-discount">
              <a href={plan.extras.seniors.places[a.placeId].url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 underline-offset-2 hover:underline dark:bg-emerald-950/40 dark:text-emerald-300" onClick={(e) => e.stopPropagation()} title={t("seniors.verify")}>
                {t("seniors.badge")}: {seniorText(plan.extras.seniors.places[a.placeId].note, locale)}
              </a>
            </p>
          )}
          {isVisit && !compact && summary && (
            <p className="mt-1 text-sm leading-snug text-muted-foreground" dir="auto">
              {summary.text}
              {summary.url && (
                <>
                  {" "}
                  <a href={summary.url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-xs underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
                    {summary.translatedFrom ? t("summaryTranslated") : t("summarySource")}
                  </a>
                </>
              )}
              {summary.lang !== locale && (
                <>
                  {" "}
                  <a href={googleTranslateUrl(summary.text, summary.lang, locale)} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-xs underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
                    {t("summaryGoogle")}
                  </a>
                </>
              )}
            </p>
          )}
          {isVisit && !compact && !summary && place && (
            <p className="mt-1 text-sm text-muted-foreground">{t(`categories.${place.category}`)}</p>
          )}
          {(isVisit || isLeisure) && !compact && a.reasons.length > 0 && (
            <ul className="mt-1 flex flex-wrap items-center gap-1">
              {/* Two reasons on the card; the data caveats (hours, source) live under "why?". */}
              {a.reasons.filter((r) => !CAVEATS.has(r.code)).slice(0, 2).map((r, i) => (
                <li key={i} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {reasonText(r)}
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWhy((v) => !v);
                  }}
                  aria-expanded={why}
                  className="inline-flex items-center gap-0.5 text-xs text-primary underline-offset-2 hover:underline"
                >
                  <HelpCircle className="size-3" aria-hidden />
                  {t("why.toggle")}
                </button>
              </li>
            </ul>
          )}
          {isVisit && !compact && why && (
            <div className="mt-2 rounded-md border border-sunset/40 bg-muted/40 p-2 text-xs" aria-label={t("why.title")}>
              <p className="font-medium">{t("why.title")}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-4 text-muted-foreground">
                {a.reasons.map((r, i) => (
                  <li key={i}>{reasonText(r)}</li>
                ))}
                {place?.source === "osm" && <li>{t("unverifiedPlace")}</li>}
                {a.dataQuality && a.dataQuality !== "verified" && <li>{t(`dataQuality.${a.dataQuality}`)}</li>}
              </ul>
            </div>
          )}
          {isVisit && !compact && a.placeId && plan.extras?.links.tickets[a.placeId] && (
            <AffiliateLinks links={plan.extras.links.tickets[a.placeId]} label={t("links.tickets")} size="xs" className="mt-1.5" about />
          )}
          {isVisit && !compact && <VoteBar activityId={a.id} />}
          {a.kind === "meal" && !compact && (() => {
            // Where the meal happens: the stop before it, else the one after.
            const day = plan.itinerary.days[dayIndex];
            // In a safari park meals are at the lodge.
            if (plan.cities.find((c) => c.slug === day.citySlug)?.kind === "park") return <p className="mt-2 text-xs text-muted-foreground">{t("nearby.lodgeMeals")}</p>;
            const i = day.activities.findIndex((x) => x.id === a.id);
            const around = [...day.activities.slice(0, i).reverse(), ...day.activities.slice(i + 1)].map((x) => (x.placeId ? plan.places[x.placeId] : undefined)).find(Boolean);
            return <DiningSuggestions venues={plan.extras?.dining?.[a.id]} at={around ? { lat: around.lat, lng: around.lng } : null} label={around ? placeLabel(around, locale) : ""} placeName={around ? shortPlaceLabel(around, locale) : ""} cafes={mealCode === "breakfast_time"} />;
          })()}
        </div>
        {isVisit && actions && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-9 shrink-0 self-start" aria-label={t("actions.menu", { name })} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal className="size-5" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={() => actions.onSwap(a.id)}>
                <ArrowLeftRight aria-hidden />
                {t("actions.swap")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => actions.onLock(a.id)}>
                {a.locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
                {a.locked ? t("actions.unlock") : t("actions.lock")}
              </DropdownMenuItem>
              {plan.itinerary.days.length > 1 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <CalendarArrowDown aria-hidden />
                    {t("actions.moveTo")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {plan.itinerary.days
                      .filter((d) => d.index !== dayIndex)
                      .map((d) => (
                        <DropdownMenuItem key={d.index} onSelect={() => actions.onMove(a.id, d.index)}>
                          {t("actions.moveToDay", { n: d.index + 1, date: fmtDate(d.date, { day: "numeric", month: "short" }) })}
                        </DropdownMenuItem>
                      ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              <DropdownMenuSeparator />
              {actions.onVisited && (
                <DropdownMenuItem onSelect={() => actions.onVisited?.(a.id)}>
                  <History aria-hidden />
                  {t("actions.visited")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onSelect={() => actions.onRemove(a.id)}>
                <Trash2 aria-hidden />
                {t("actions.remove")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}
