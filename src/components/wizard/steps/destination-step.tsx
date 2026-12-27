"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Globe, Search, X } from "lucide-react";
import { CountryFlag } from "@/components/country-flag";
import { Chip, inputClass } from "../controls";
import { Photo } from "@/components/photo";
import type { StepProps } from "../step-props";
import type { CustomCity, Destination } from "@/lib/planner/types";
import { cn } from "@/lib/utils";
import { countryMatches } from "@/lib/data/country-match";

const MAX_DESTINATIONS = 3;
const TOP_COUNT = 30;

type CityResult = { slug: string; names: { en: string; he?: string; local?: string; [k: string]: string | undefined }; center: { lat: number; lng: number }; bbox: [number, number, number, number]; image?: { url: string; page: string | null } | null; kind?: "city" | "park" };

export function DestinationStep({ prefs, set, ctx, errors }: StepProps) {
  const t = useTranslations("wizard.destination");
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query.trim().toLowerCase());

  const selectedCodes = prefs.destinations.map((d) => d.countryCode);
  const byCode = useMemo(() => new Map(ctx.countries.map((c) => [c.code, c])), [ctx.countries]);

  const results = useMemo(() => {
    if (!deferred) return ctx.countries.slice(0, TOP_COUNT);
    return ctx.countries.filter((c) => countryMatches(c, deferred));
  }, [ctx.countries, deferred]);

  const full = prefs.destinations.length >= MAX_DESTINATIONS;

  function toggleCountry(code: string) {
    if (selectedCodes.includes(code)) {
      set(
        "destinations",
        prefs.destinations.filter((d) => d.countryCode !== code),
      );
    } else if (!full) {
      set("destinations", [...prefs.destinations, { countryCode: code, cities: [] }]);
      // The country is chosen: clear the search and bring its city picker (at the top) into view.
      setQuery("");
      requestAnimationFrame(() => document.getElementById("selected-title")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function updateDestination(code: string, patch: (d: Destination) => Destination) {
    set(
      "destinations",
      prefs.destinations.map((d) => (d.countryCode === code ? patch(d) : d)),
    );
  }

  function toggleCity(code: string, slug: string) {
    updateDestination(code, (d) => ({ ...d, cities: d.cities.includes(slug) ? d.cities.filter((s) => s !== slug) : [...d.cities, slug] }));
  }

  function addCustomCity(code: string, city: CityResult) {
    updateDestination(code, (d) => {
      if (d.cities.includes(city.slug)) return d;
      const custom: CustomCity = { slug: city.slug, names: { ...city.names, en: city.names.en } as CustomCity["names"], center: city.center, bbox: city.bbox };
      return { ...d, cities: [...d.cities, city.slug], customCities: [...(d.customCities ?? []), custom] };
    });
  }

  function removeCustomCity(code: string, slug: string) {
    updateDestination(code, (d) => ({
      ...d,
      cities: d.cities.filter((s) => s !== slug),
      customCities: (d.customCities ?? []).filter((c) => c.slug !== slug),
    }));
  }

  return (
    <div className="space-y-6">
      {prefs.destinations.length > 0 && (
        <section aria-labelledby="selected-title" className="space-y-4">
          <h3 id="selected-title" className="font-medium">
            {t("selected")}
          </h3>
          {prefs.destinations.map((d) => {
            const c = byCode.get(d.countryCode);
            if (!c) return null;
            const cities = ctx.cities[d.countryCode] ?? [];
            return (
              <div key={d.countryCode} className="rounded-md border bg-card p-4">
                <div className="flex items-center gap-3">
                  <CountryFlag code={c.code} size={24} />
                  <span className="flex-1 font-semibold">
                    {c.name}
                    {c.local && <span className="ms-2 text-sm font-normal text-muted-foreground" dir="auto">{c.local}</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCountry(d.countryCode)}
                    aria-label={t("remove", { name: c.name })}
                    className="grid size-9 place-items-center rounded-full hover:bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
                {c.demo ? (
                  cities.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-medium">{t("cities", { country: c.name })}</p>
                      <p className="text-xs text-muted-foreground">{t("citiesHint")}</p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {cities.map((city) => {
                          const selected = d.cities.includes(city.slug);
                          return city.image ? (
                            <button
                              key={city.slug}
                              type="button"
                              role="checkbox"
                              aria-checked={selected}
                              onClick={() => toggleCity(d.countryCode, city.slug)}
                              className={cn(
                                "group relative overflow-hidden rounded-md border text-start outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                                selected ? "border-primary ring-2 ring-primary" : "border-foreground/15 hover:border-foreground/40",
                              )}
                            >
                              <Photo image={city.image} alt={city.name} width={480} className="aspect-[4/3] w-full" sizes="(max-width: 640px) 100vw, 240px" />
                              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-white">
                                <span className="block font-semibold leading-tight">{city.name}</span>
                                {city.local && <span className="block text-xs opacity-80" dir="auto">{city.local}</span>}
                              </span>
                              {selected && <Check className="absolute end-2 top-2 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" aria-hidden />}
                            </button>
                          ) : (
                            <Chip key={city.slug} selected={selected} onToggle={() => toggleCity(d.countryCode, city.slug)}>
                              {city.name}
                              {city.local && <span className="text-xs opacity-70" dir="auto">{city.local}</span>}
                            </Chip>
                          );
                        })}
                      </div>
                    </div>
                  )
                ) : null}
                {(
                  <CustomCityPicker
                    countryCode={d.countryCode}
                    countryName={c.name}
                    locale={ctx.locale}
                    demo={c.demo}
                    exclude={cities.map((x) => x.slug)}
                    chosen={d.customCities ?? []}
                    onAdd={(city) => addCustomCity(d.countryCode, city)}
                    onRemove={(slug) => removeCustomCity(d.countryCode, slug)}
                    hasError={errors.includes("destination.cityRequired")}
                  />
                )}
              </div>
            );
          })}
          {/* Countries chosen: say what the list below is for, so it does not read as a second question. */}
          <p role="status" className="rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm font-medium">
            {full ? t("doneFull") : t("addAnother")}
          </p>
        </section>
      )}

      <section aria-labelledby="search-title">
        {prefs.destinations.length > 0 && !full && <h3 className="mb-2 font-medium">{t("addAnotherTitle")}</h3>}
        <label className="relative block">
          <span id="search-title" className="sr-only">
            {t("search")}
          </span>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            className={cn(inputClass, "ps-11")}
          />
        </label>
        {!deferred && <p className="mt-2 text-sm font-medium">{t("showingTop", { count: TOP_COUNT })}</p>}
        {results.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{t("noResults")}</p>}
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {results.map((c) => {
            const selected = selectedCodes.includes(c.code);
            const disabled = full && !selected;
            return (
              <li key={c.code}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => toggleCountry(c.code)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-md border-2 px-3 py-2 text-start transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected ? "border-primary bg-primary/5" : "border-border bg-card",
                    disabled ? "cursor-not-allowed opacity-60" : "hover:border-primary/40",
                  )}
                >
                  <CountryFlag code={c.code} size={24} />
                  <span className="min-w-0 flex-1">
                    {/* No aria-label: the visible name, local name and badge are the accessible name. */}
                    <span className="block truncate font-medium">{c.name}</span>
                    {c.local && (
                      <span className="block truncate text-xs text-muted-foreground" dir="auto">
                        {c.local}
                      </span>
                    )}
                  </span>
                  {/* Where the data comes from is shown on the plan itself; here it was only jargon. */}
                  {selected && <Check className="size-5 text-primary" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {errors.includes("destination.required") && (
        <p role="alert" className="text-sm text-destructive">
          {t("required")}
        </p>
      )}
    </div>
  );
}

/** City search (Nominatim through /api/cities) for countries without a curated seed. */
function CustomCityPicker({
  countryCode,
  countryName,
  locale,
  demo = false,
  exclude = [],
  chosen,
  onAdd,
  onRemove,
  hasError,
}: {
  countryCode: string;
  countryName: string;
  locale: string;
  /** Demo country: the seed tiles are shown above; this picker only adds the catalogue's extra cities and search. */
  demo?: boolean;
  /** Slugs already shown as tiles above (the curated demo cities). */
  exclude?: string[];
  chosen: CustomCity[];
  onAdd: (city: CityResult) => void;
  onRemove: (slug: string) => void;
  hasError: boolean;
}) {
  const t = useTranslations("wizard.destination");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CityResult[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [prebuilt, setPrebuilt] = useState<CityResult[]>([]);
  const deferred = useDeferredValue(query.trim());

  // The world catalogue's cities for this country: instant, with photos, selectable like the demo tiles.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/cities?country=${countryCode}&locale=${locale}`, { signal: controller.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as { cities?: CityResult[]; provider?: string }) : null))
      .then((json) => setPrebuilt(json?.provider === "world" ? (json.cities ?? []).filter((c) => !c.slug.startsWith("osm-")) : []))
      .catch(() => undefined);
    return () => controller.abort();
  }, [countryCode, locale]);

  useEffect(() => {
    if (deferred.length < 2) {
      setResults([]);
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/cities?country=${countryCode}&q=${encodeURIComponent(deferred)}&locale=${locale}`, { signal: controller.signal });
        const json = (await res.json()) as { cities?: CityResult[] };
        setResults(json.cities ?? []);
        setStatus("idle");
      } catch (err) {
        if ((err as Error).name !== "AbortError") setStatus("error");
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [deferred, countryCode, locale]);

  const label = (names: CityResult["names"]) => {
    const l = names[locale] ?? names.en;
    return names.local && names.local !== l ? `${l} / ${names.local}` : l;
  };

  const collator = new Intl.Collator(locale);
  const tiles = prebuilt.filter((p) => !exclude.includes(p.slug)).sort((a, b) => collator.compare(a.names[locale] ?? a.names.en, b.names[locale] ?? b.names.en));
  const chosenSlugs = new Set(chosen.map((c) => c.slug));
  if (demo && tiles.length === 0) return null;

  return (
    <div className="mt-3">
      <p className="text-sm font-medium">{t(demo ? "moreCities" : tiles.length ? "coveredCities" : "osmCities", { country: countryName })}</p>
      <p className="text-xs text-muted-foreground">{tiles.length ? t("coveredCitiesHint") : t("osmCitiesHint")}</p>
      {tiles.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tiles.map((city) => {
            const selected = chosenSlugs.has(city.slug);
            const name = label(city.names);
            return city.image ? (
              <button
                key={city.slug}
                type="button"
                role="checkbox"
                aria-checked={selected}
                onClick={() => (selected ? onRemove(city.slug) : onAdd(city))}
                className={cn(
                  "group relative overflow-hidden rounded-md border text-start outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected ? "border-primary ring-2 ring-primary" : "border-foreground/15 hover:border-foreground/40",
                )}
              >
                <Photo image={city.image} alt={name} width={480} className="aspect-[4/3] w-full" sizes="(max-width: 640px) 50vw, 240px" />
                {city.kind === "park" && (
                  <span className="absolute start-2 top-2 rounded-full bg-amber-600 px-2 py-0.5 text-xs font-semibold text-white shadow">{t("parkBadge")}</span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-white">
                  <span className="block font-semibold leading-tight">{city.names[locale] ?? city.names.en}</span>
                  {city.names.local && city.names.local !== (city.names[locale] ?? city.names.en) && <span className="block text-xs opacity-80" dir="auto">{city.names.local}</span>}
                </span>
                {selected && <Check className="absolute end-2 top-2 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" aria-hidden />}
              </button>
            ) : (
              <Chip key={city.slug} selected={selected} onToggle={() => (selected ? onRemove(city.slug) : onAdd(city))}>
                {name}
              </Chip>
            );
          })}
        </div>
      )}
      {chosen.filter((c) => !tiles.some((p) => p.slug === c.slug)).length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {chosen.filter((c) => !tiles.some((p) => p.slug === c.slug)).map((c) => (
            <li key={c.slug}>
              <Chip selected onToggle={() => onRemove(c.slug)} ariaLabel={t("remove", { name: label(c.names) })}>
                {label(c.names)}
                <X className="size-3.5" aria-hidden />
              </Chip>
            </li>
          ))}
        </ul>
      )}
      <label className="relative mt-2 block">
        <span className="sr-only">{t("citySearch")}</span>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("citySearchPlaceholder")}
          autoComplete="off"
          className={cn(inputClass, "h-11 ps-10 text-sm")}
          aria-invalid={hasError}
        />
      </label>
      {status === "loading" && <p className="mt-1 text-xs text-muted-foreground">{t("citySearching")}</p>}
      {status === "error" && <p className="mt-1 text-xs text-destructive">{t("citySearchError")}</p>}
      {results.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {results
            .filter((r) => !chosen.some((c) => c.slug === r.slug) && !tiles.some((p) => p.slug === r.slug))
            .map((r) => (
              <li key={r.slug}>
                <button
                  type="button"
                  onClick={() => {
                    onAdd(r);
                    setQuery("");
                  }}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-start text-sm hover:bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Globe className="size-4 text-muted-foreground" aria-hidden />
                  {label(r.names)}
                </button>
              </li>
            ))}
        </ul>
      )}
      {hasError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("cityRequired")}
        </p>
      )}
    </div>
  );
}
