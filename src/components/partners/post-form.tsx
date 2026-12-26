"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Send } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Chip, inputClass } from "@/components/wizard/controls";
import type { CountryLite } from "@/lib/data/countries-lite";
import { costItems, genders, hasContact, MIN_AGE, postKinds, type CostItem, type Gender, type PostKind } from "@/lib/partners/schema";
import { isOneDay } from "@/lib/partners/rules";
import { isError, partnersApi } from "./api";
import { PartnerProfileForm } from "./profile-form";

type City = { slug: string; names: Record<string, string> };

/**
 * New "looking for a partner" post. Opened from a trip it arrives filled in (kind, country, city,
 * dates, activity); opened from the board it starts empty.
 */
export function PostForm({ countries }: { countries: CountryLite[] }) {
  const t = useTranslations("partners");
  const tf = useTranslations("partners.form");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const { status } = useSession();
  const [hasProfile, setHasProfile] = useState<boolean | undefined>(undefined);

  const placeNamesParam = useMemo(() => {
    try {
      return params.get("placeNames") ? (JSON.parse(params.get("placeNames")!) as Record<string, string>) : null;
    } catch {
      return null;
    }
  }, [params]);

  const [kind, setKind] = useState<PostKind>((postKinds as readonly string[]).includes(params.get("kind") ?? "") ? (params.get("kind") as PostKind) : "leg");
  const [country, setCountry] = useState(params.get("country") ?? "");
  const [city, setCity] = useState(params.get("city") ?? "");
  const [cities, setCities] = useState<City[]>([]);
  const [placeName, setPlaceName] = useState(placeNamesParam ? (placeNamesParam[locale] ?? placeNamesParam.en ?? "") : "");
  const [costItem, setCostItem] = useState<CostItem>((params.get("cost") as CostItem) || "car");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");
  const [text, setText] = useState("");
  const [wantGenders, setWantGenders] = useState<Gender[]>([]);
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [kids, setKids] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "error" | "limit">("idle");

  useEffect(() => {
    if (status !== "authenticated") return;
    void partnersApi.profile().then((r) => setHasProfile(!isError(r) && Boolean(r.profile) && !r.profile!.suspended));
  }, [status]);

  useEffect(() => {
    if (!country) return setCities([]);
    void fetch(`/api/cities?country=${country}&locale=${locale}`)
      .then((r) => (r.ok ? r.json() : { cities: [] }))
      .then((j: { cities: City[] }) => setCities(j.cities ?? []))
      .catch(() => setCities([]));
  }, [country, locale]);

  const oneDay = isOneDay(kind);
  const end = oneDay ? from : to;
  const cityRequired = kind !== "trip";
  const kidsAges = kids
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 17);
  const valid =
    country &&
    (!cityRequired || city) &&
    from &&
    end &&
    end >= from &&
    text.trim().length >= 10 &&
    !hasContact(text) &&
    (kind !== "activity" || placeName.trim().length >= 2) &&
    (kind !== "family" || kidsAges.length > 0);

  async function submit() {
    const countryLite = countries.find((c) => c.code === country);
    const cityObj = cities.find((c) => c.slug === city);
    const cityNames = cityObj ? cityObj.names : { en: countryLite?.en ?? countryLite?.name ?? country, [locale]: countryLite?.name ?? country };
    const placeNames = kind === "activity" ? (placeNamesParam && (placeNamesParam[locale] ?? placeNamesParam.en) === placeName ? placeNamesParam : { en: placeName.trim(), [locale]: placeName.trim() }) : null;
    setState("saving");
    const r = await partnersApi.createPost({
      kind,
      tripId: params.get("trip"),
      countryCode: country,
      citySlug: city || null,
      cityNames,
      placeId: kind === "activity" ? params.get("place") : null,
      placeNames,
      costItem: kind === "costs" ? costItem : null,
      startDate: from,
      endDate: end,
      text: text.trim(),
      wants: { genders: wantGenders, ageMin: ageMin ? Number(ageMin) : null, ageMax: ageMax ? Number(ageMax) : null, kidsAges: kind === "family" ? kidsAges : [] },
    });
    if (isError(r)) return setState(r.error === "limit" ? "limit" : "error");
    router.push(`/partners/post/${r.post.id}`);
  }

  if (status === "unauthenticated") {
    return (
      <p className="rounded-md border bg-card p-5 text-sm">
        {t("guest.body")}{" "}
        <Link href={{ pathname: "/signin", query: { callbackUrl: `/partners/new?${params}` } }} className="text-primary underline">
          {t("guest.signIn")}
        </Link>
      </p>
    );
  }
  if (hasProfile === undefined) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  if (!hasProfile) return <PartnerProfileForm first onSaved={() => setHasProfile(true)} />;

  const field = "block space-y-1 text-sm";
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void submit();
      }}
    >
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{tf("kind")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {postKinds.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-md border p-3 text-start outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${kind === k ? "border-primary bg-primary/5" : "bg-card hover:border-foreground/40"}`}
            >
              <span className="block font-medium">{t(`kinds.${k}.title`)}</span>
              <span className="block text-xs text-muted-foreground">{t(`kinds.${k}.desc`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={field}>
          <span className="font-medium">{tf("country")}</span>
          <select className={inputClass} value={country} onChange={(e) => (setCountry(e.target.value), setCity(""))} required>
            <option value="">{tf("choose")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          <span className="font-medium">{tf("city")}</span>
          <select className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} disabled={!country}>
            <option value="">{cityRequired ? tf("choose") : tf("wholeCountry")}</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.names[locale] ?? c.names.en}
              </option>
            ))}
          </select>
        </label>
        {kind === "activity" && (
          <label className={`${field} sm:col-span-2`}>
            <span className="font-medium">{tf("activity")}</span>
            <input className={inputClass} value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder={tf("activityPlaceholder")} maxLength={120} />
          </label>
        )}
        {kind === "costs" && (
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">{tf("costItem")}</legend>
            <div className="flex flex-wrap gap-2">
              {costItems.map((c) => (
                <Chip key={c} selected={costItem === c} onToggle={() => setCostItem(c)}>
                  {t(`costItems.${c}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}
        {kind === "family" && (
          <label className={`${field} sm:col-span-2`}>
            <span className="font-medium">{tf("kids")}</span>
            <input className={inputClass} value={kids} onChange={(e) => setKids(e.target.value)} placeholder={tf("kidsPlaceholder")} inputMode="numeric" />
          </label>
        )}
        <label className={field}>
          <span className="font-medium">{oneDay ? tf("date") : tf("from")}</span>
          <input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} required />
        </label>
        {!oneDay && (
          <label className={field}>
            <span className="font-medium">{tf("to")}</span>
            <input type="date" className={inputClass} value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
          </label>
        )}
      </div>

      <label className={field}>
        <span className="font-medium">{tf("text")}</span>
        <textarea className={`${inputClass} min-h-28`} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={tf(`placeholders.${kind}`)} />
        <span className={`block text-xs ${hasContact(text) ? "text-destructive" : "text-muted-foreground"}`}>{hasContact(text) ? t("contact") : tf("textHint")}</span>
      </label>

      <fieldset className="space-y-3 rounded-md border bg-card p-4">
        <legend className="px-1 text-sm font-medium">{tf("wants")}</legend>
        <div className="flex flex-wrap gap-2">
          {genders
            .filter((g) => g !== "undisclosed")
            .map((g) => (
              <Chip key={g} selected={wantGenders.includes(g)} onToggle={() => setWantGenders((w) => (w.includes(g) ? w.filter((x) => x !== g) : [...w, g]))}>
                {t(`genders.${g}`)}
              </Chip>
            ))}
        </div>
        <p className="text-xs text-muted-foreground">{tf("wantsHint")}</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{tf("ages")}</span>
          <input className={`${inputClass} w-20`} inputMode="numeric" placeholder={String(MIN_AGE)} value={ageMin} onChange={(e) => setAgeMin(e.target.value.replace(/\D/g, "").slice(0, 2))} aria-label={tf("ageMin")} />
          <span>–</span>
          <input className={`${inputClass} w-20`} inputMode="numeric" placeholder="99" value={ageMax} onChange={(e) => setAgeMax(e.target.value.replace(/\D/g, "").slice(0, 2))} aria-label={tf("ageMax")} />
        </div>
      </fieldset>

      <p className="text-xs text-muted-foreground">{tf("privacy")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!valid || state === "saving"}>
          <Send aria-hidden />
          {state === "saving" ? tf("publishing") : tf("publish")}
        </Button>
        <span role="status" className="text-sm text-destructive">
          {state === "error" && tf("error")}
          {state === "limit" && tf("limit")}
        </span>
      </div>
    </form>
  );
}
