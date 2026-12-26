"use client";

import { useDeferredValue, useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Ban, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip, FieldLabel, inputClass } from "../controls";
import type { StepProps } from "../step-props";
import { avoidKinds, type AvoidKind } from "@/lib/planner/types";

type Suggestion = { placeId: string | null; name: string; city: string };

/**
 * "What we'd rather skip": kinds of places (mosques, churches, museums ...) and named places.
 * The planner leaves them out (planner/avoid.ts); a place on the must-visit list above still wins.
 */
export function AvoidSection({ prefs, set, ctx }: Pick<StepProps, "prefs" | "set" | "ctx">) {
  const t = useTranslations("wizard.wishlist.avoid");
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query.trim());
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const inputId = useId();
  const avoid = prefs.avoid ?? { kinds: [], places: [] };
  const full = avoid.places.length >= 20;

  const countries = prefs.destinations.map((d) => d.countryCode).join(",");
  const cities = prefs.destinations.flatMap((d) => d.cities).join(",");

  useEffect(() => {
    if (deferred.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({ q: deferred, countries, cities, locale: ctx.locale });
    fetch(`/api/places/suggest?${params}`, { signal: controller.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as { suggestions: Suggestion[] }) : { suggestions: [] }))
      .then((json) => setSuggestions(json.suggestions.slice(0, 6)))
      .catch(() => undefined);
    return () => controller.abort();
  }, [deferred, countries, cities, ctx.locale]);

  function toggle(kind: AvoidKind) {
    const kinds = avoid.kinds.includes(kind) ? avoid.kinds.filter((k) => k !== kind) : [...avoid.kinds, kind];
    set("avoid", { ...avoid, kinds });
  }

  function add(entry: { name: string; placeId: string | null }) {
    const name = entry.name.trim();
    if (full || name.length < 2) return;
    if (avoid.places.some((p) => (entry.placeId && p.placeId === entry.placeId) || p.name.toLowerCase() === name.toLowerCase())) return;
    set("avoid", { ...avoid, places: [...avoid.places, { name, placeId: entry.placeId }] });
    setQuery("");
    setSuggestions([]);
  }

  function remove(index: number) {
    set("avoid", { ...avoid, places: avoid.places.filter((_, i) => i !== index) });
  }

  return (
    <section className="space-y-4 border-t pt-6" aria-labelledby={`${inputId}-title`}>
      <div className="space-y-1">
        <h3 id={`${inputId}-title`} className="flex items-center gap-2 text-base font-semibold">
          <Ban className="size-4 text-muted-foreground" aria-hidden />
          {t("title")}
        </h3>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("kindsLabel")}>
        {avoidKinds.map((k) => (
          <Chip key={k} selected={avoid.kinds.includes(k)} onToggle={() => toggle(k)}>
            {t(`kinds.${k}`)}
          </Chip>
        ))}
      </div>

      <div className="space-y-2">
        <FieldLabel htmlFor={inputId} hint={t("hint")}>
          {t("label")}
        </FieldLabel>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add({ name: query, placeId: null });
              }
            }}
            placeholder={t("placeholder")}
            className={`${inputClass} flex-1`}
            autoComplete="off"
            disabled={full}
          />
          <Button type="button" variant="outline" onClick={() => add({ name: query, placeId: null })} disabled={full || query.trim().length < 2}>
            <Plus aria-hidden />
            {t("add")}
          </Button>
        </div>
        {suggestions.length > 0 && (
          <ul className="divide-y rounded-md border bg-card" aria-label={t("suggestions")}>
            {suggestions.map((s) => (
              <li key={`${s.placeId ?? "free"}:${s.name}`}>
                <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-muted" onClick={() => add({ name: s.name, placeId: s.placeId })}>
                  <Ban className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex-1">{s.name}</span>
                  <span className="text-xs text-muted-foreground">{s.city}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {avoid.places.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label={t("listLabel")}>
            {avoid.places.map((p, i) => (
              <li key={`${p.placeId ?? "free"}:${p.name}`} className="inline-flex items-center gap-1 rounded-sm border bg-card py-1 ps-3 pe-1 text-sm">
                <span className="line-through decoration-muted-foreground/60">{p.name}</span>
                <Button type="button" size="icon" variant="ghost" className="size-7" aria-label={t("remove", { name: p.name })} onClick={() => remove(i)}>
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
