"use client";

import { useTranslations } from "next-intl";
import { useCalendarFormat } from "@/lib/i18n/use-calendar-format";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CloudRain, Info, Minus, Navigation, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Activity } from "@/lib/planner/itinerary";
import type { GuestPlan } from "@/lib/guest/trips";
import { useDistance } from "@/lib/units/use-distance";
import { dayDirectionsUrl, dayTripRoutes } from "@/lib/trip/google-maps";
import { cn } from "@/lib/utils";
import { ActivityCard, type ActivityActions } from "./activity-card";
import { usePlanText } from "./use-plan-text";
import { dayWhyLines } from "@/lib/trip/day-why";
import { dayFit } from "@/lib/trip/day-fit";
import type { Traveler } from "@/lib/planner/types";
import { WeatherBadge } from "./weather-badge";
import { EveningPanel } from "./evening-panel";

type Props = {
  /** Named travellers, for the "fits everyone / heavy for X" line. */
  travelers?: Traveler[];
  plan: GuestPlan;
  dayIndex: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  actions?: ActivityActions & {
    onReorder: (dayIndex: number, placeIds: string[]) => void;
    onRebalance: (dayIndex: number, direction: "lighter" | "heavier") => void;
    onRebuild: (dayIndex: number) => void;
  };
  busy: boolean;
};

export function DayTimeline({ plan, dayIndex, selectedId, onSelect, actions, busy, travelers = [] }: Props) {
  const t = useTranslations("plan");
  const fmtDate = useCalendarFormat();
  const distance = useDistance();
  const { reasonText, warningText, name, shortName, city } = usePlanText(plan);
  const day = plan.itinerary.days[dayIndex];
  const directions = dayDirectionsUrl(plan, dayIndex);
  const trip = dayTripRoutes(plan, dayIndex);
  const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const fit = dayFit(day, plan.places, travelers);
  const dayWhy = dayWhyLines(plan, day, {
    compact: (max) => t("why.compact", { minutes: max }),
    timed: (count) => t("why.timed", { count }),
    rain: (count) => t("why.rain", { count }),
    wishes: (count) => t("why.wishes", { count }),
  });
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (!day) return null;

  const visits = day.activities.filter((a) => a.kind === "visit");
  const visitIds = visits.map((a) => a.placeId!);
  const dayWarnings = [...day.warnings, ...plan.itinerary.warnings.filter((w) => w.dayIndex === day.index)].filter(
    (w) => w.code !== "unverified_data" && w.code !== "advance_booking_needed",
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = visitIds.indexOf(String(active.id));
    const to = visitIds.indexOf(String(over.id));
    if (from < 0 || to < 0 || !actions) return;
    const next = [...visitIds];
    next.splice(from, 1);
    next.splice(to, 0, String(active.id));
    actions.onReorder(day.index, next);
  }

  let visitCounter = -1;

  return (
    <section aria-label={t("dayTitle", { n: day.index + 1 })} className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">
            {t("dayTitle", { n: day.index + 1 })}
            <span className="ms-2 text-base font-normal text-muted-foreground">
              {fmtDate(day.date, { weekday: "long", day: "numeric", month: "long" })}
            </span>
          </h2>
          <p className="text-sm text-muted-foreground">
            {city(day.citySlug)}
            {day.kind !== "full" && ` · ${t(`kinds.${day.kind}`)}`}
            {day.theme && ` · ${t(`themes.${day.theme}` as never)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <WeatherBadge weather={plan.extras?.weather[day.date]} />
          <Badge variant={day.stats.intensity === "heavy" ? "default" : "secondary"}>{t(`intensity.${day.stats.intensity}`)}</Badge>
          <span className="text-muted-foreground">{t("walk", { distance: distance(day.stats.walkKm) })}</span>
          <span className="text-muted-foreground">{t("placesCount", { count: visits.length })}</span>
        </div>
      </header>

      {travelers.length > 0 && visits.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 text-xs" aria-label={t("fit.label")}>
          {fit.length === 0 ? (
            <li className="rounded-sm border border-emerald-600/40 px-2 py-0.5 text-emerald-800 dark:text-emerald-300">{t("fit.all")}</li>
          ) : (
            fit.map((f) => (
              <li key={f.traveler.id} className="rounded-sm border border-amber-600/50 px-2 py-0.5 text-amber-800 dark:text-amber-300" title={f.issues.map((i) => t(`fit.issues.${i}`)).join(" · ")}>
                {t("fit.heavyFor", { name: f.traveler.name || t(`fit.kinds.${f.traveler.kind}`) })}: {f.issues.map((i) => t(`fit.issues.${i}`)).join(", ")}
              </li>
            ))
          )}
        </ul>
      )}

      {dayWhy.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 text-xs" aria-label={t("why.dayTitle")}>
          {dayWhy.map((w, i) => (
            <li key={i} className="rounded-sm border border-sunset/50 px-2 py-0.5 text-muted-foreground">
              {w}
            </li>
          ))}
        </ul>
      )}

      {trip && (
        <div className={cn("rounded-md border p-3 text-sm", trip.long ? "border-amber-600/50 bg-amber-50/60 dark:bg-amber-950/20" : "bg-card")} data-testid="day-trip">
          <p className="font-medium">
            {t(trip.long ? "dayTrip.titleLong" : "dayTrip.title", { city: city(day.citySlug), time: hm(trip.minutesEachWay) })}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t(trip.long ? "dayTrip.hintLong" : "dayTrip.hint")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <a href={trip.there.transit} target="_blank" rel="noopener noreferrer">
                <Navigation aria-hidden />
                {t("dayTrip.there")}
              </a>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <a href={trip.back.transit} target="_blank" rel="noopener noreferrer">
                <Navigation className="rtl:-scale-x-100" aria-hidden />
                {t("dayTrip.back")}
              </a>
            </Button>
            <a href={trip.there.driving} target="_blank" rel="noopener noreferrer" className="self-center text-xs text-primary underline-offset-2 hover:underline">
              {t("dayTrip.byCar")}
            </a>
          </div>
        </div>
      )}

      {directions && (
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="secondary">
            <a href={directions.url} target="_blank" rel="noopener noreferrer">
              <Navigation aria-hidden />
              {t("map.navigateDay")}
            </a>
          </Button>
          <span className="text-xs text-muted-foreground">{directions.truncated ? t("map.navigateTruncated", { max: 10 }) : t("map.navigateHint")}</span>
        </div>
      )}

      {actions && (
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy || visits.length === 0} onClick={() => actions.onRebalance(day.index, "lighter")}>
          <Minus aria-hidden />
          {t("actions.lighter")}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => actions.onRebalance(day.index, "heavier")}>
          <Plus aria-hidden />
          {t("actions.heavier")}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => actions.onRebuild(day.index)}>
          <RefreshCw aria-hidden />
          {t("actions.rebuild")}
        </Button>
      </div>
      )}

      {dayWarnings.length > 0 && (
        <ul className="space-y-1 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          {dayWarnings.map((w, i) => (
            <li key={i} className="flex items-start gap-2">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {warningText(w)}
                {w.placeId && <span className="text-muted-foreground"> ({name(w.placeId)})</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {visits.length === 0 ? (
        // A late landing leaves no time for sightseeing: that is not "we ran out of attractions".
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t(day.kind === "arrival" ? "emptyArrival" : "emptyDay")}</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={visitIds} strategy={verticalListSortingStrategy}>
            <ol className="space-y-3">
              {day.activities.map((a) => {
                if (a.kind === "visit") visitCounter += 1;
                return a.kind === "visit" && actions ? (
                  <SortableActivity
                    key={a.id}
                    plan={plan}
                    dayIndex={day.index}
                    activity={a}
                    index={visitCounter}
                    selected={selectedId === a.id}
                    onSelect={onSelect}
                    actions={actions}
                    reasonText={reasonText}
                  />
                ) : (
                  <ActivityCard key={a.id} plan={plan} dayIndex={day.index} activity={a} index={visitCounter} selected={a.kind === "visit" && selectedId === a.id} onSelect={onSelect} reasonText={reasonText} />
                );
              })}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      {plan.cities.find((c) => c.slug === day.citySlug)?.kind === "park" && day.kind !== "departure" && (
        <p className="rounded-md border border-dashed bg-card/60 p-4 text-sm text-muted-foreground" data-testid="evening-lodge">
          {t("nearby.lodgeEvening")}
        </p>
      )}
      {plan.extras?.evenings?.[String(day.index)] && day.kind !== "departure" && (
        <EveningPanel evening={plan.extras.evenings[String(day.index)]} date={day.date} cityLabel={city(day.citySlug)} />
      )}

      {day.rainPlan.length > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          <CloudRain className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold text-foreground">{t("rainPlan")}</p>
            {/* One place a line, in the traveller's language only: "local / translated" pairs read badly here. */}
            <ul className="mt-1 list-disc space-y-0.5 ps-4">
              {day.rainPlan.map((id) => (
                <li key={id}>{shortName(id)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

function SortableActivity(props: {
  plan: GuestPlan;
  dayIndex: number;
  activity: Activity;
  index: number;
  selected: boolean;
  onSelect: (id: string | null) => void;
  actions: ActivityActions;
  reasonText: Parameters<typeof ActivityCard>[0]["reasonText"];
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: props.activity.placeId! });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };
  return (
    <ActivityCard {...props} itemRef={setNodeRef} itemStyle={style} dragHandle={{ ...attributes, ...listeners, ref: setActivatorNodeRef }} />
  );
}
