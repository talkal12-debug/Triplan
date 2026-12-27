import type { Metadata } from "next";
import { shareMeta } from "@/lib/share-meta";
import { countryPhoto } from "@/lib/data/showcase";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowLeft,
  Car,
  Clock,
  Coins,
  Droplets,
  Globe,
  HandCoins,
  Landmark,
  Languages,
  Phone,
  Plug,
  Siren,
} from "lucide-react";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { countries, countryName, getCountry, getCountryExtras, isDemoCountry } from "@/lib/data/countries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink } from "@/components/external-link";
import { CountryFlag } from "@/components/country-flag";
import { SocketFace } from "@/components/know-before/socket-face";
import { countryOffsets, formatOffset } from "@/lib/data/timezones";
import { countryPlugs, israeliPlugFit, lowVoltage } from "@/lib/data/plugs";

type Props = { params: Promise<{ locale: string; country: string }> };

export function generateStaticParams() {
  return countries.map((c) => ({ country: c.code.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  const c = getCountry(country);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "knowBefore" });
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const title = `${countryName(c, uiLocale)} · ${t("title")}`;
  const image = countryPhoto(c.code);
  return { title, ...shareMeta({ locale, title, description: t("countryIntro", { country: countryName(c, uiLocale) }), image }) };
}

const officialLinks = [
  { key: "linkMfa", href: "https://www.gov.il/he/departments/ministry_of_foreign_affairs" },
  { key: "linkWho", href: "https://www.who.int/travel-advice" },
  { key: "linkCdc", href: "https://wwwnc.cdc.gov/travel/destinations/list" },
  { key: "linkIata", href: "https://www.iatatravelcentre.com/" },
] as const;

export default async function CountryPage({ params }: Props) {
  const { locale, country: code } = await params;
  setRequestLocale(locale);
  const country = getCountry(code);
  if (!country) notFound();

  const t = await getTranslations("knowBefore");
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const name = countryName(country, uiLocale);
  const local = country.names.local && country.names.local !== name ? country.names.local : null;
  const extras = getCountryExtras(country.code);
  const demo = isDemoCountry(country.code);
  const listFormat = new Intl.ListFormat(uiLocale, { style: "long", type: "conjunction" });

  /** `inherit`: a sentence in the page's language, not a name from the dataset (dir="auto" would read "UTC" as LTR). */
  const facts: { key: string; icon: typeof Coins; value: string; inherit?: boolean }[] = [
    {
      key: "currency",
      icon: Coins,
      value: country.currencies.length
        ? listFormat.format(country.currencies.map((c) => `${c.name} (${c.code}${c.symbol ? `, ${c.symbol}` : ""})`))
        : t("unknown"),
    },
    { key: "languages", icon: Languages, value: country.languages.length ? listFormat.format(country.languages) : t("unknown") },
    { key: "drivingSide", icon: Car, value: t(country.drivingSide) },
    { key: "callingCode", icon: Phone, value: country.callingCode || t("unknown") },
    { key: "timezones", icon: Clock, value: timezoneText(), inherit: true },
    { key: "capital", icon: Landmark, value: country.capital ?? t("unknown") },
    {
      key: "region",
      icon: Globe,
      value: country.subregion
        ? `${regionName(country.subregion)}, ${regionName(country.region)}`
        : regionName(country.region),
    },
  ];

  /** From the IANA tz database, with this year's summer time: "UTC+1, ובשעון קיץ UTC+2". */
  function timezoneText(): string {
    const offs = countryOffsets(country!.code);
    if (!offs.length) return t("unknown");
    // Each offset in a left-to-right isolate, or "UTC−10" breaks apart inside a Hebrew sentence.
    const iso = (min: number) => `\u2066${formatOffset(min)}\u2069`;
    const one = (o: (typeof offs)[number]) => (o.dst === null ? iso(o.std) : t("tzSummer", { std: iso(o.std), dst: iso(o.dst) }));
    const std = [...new Set(offs.map((o) => o.std))];
    if (std.length <= 2 && offs.length <= 2) return offs.map(one).join(" · ");
    const all = offs.flatMap((o) => (o.dst === null ? [o.std] : [o.std, o.dst]));
    const args = { count: std.length, from: iso(Math.min(...all)), to: iso(Math.max(...all)) };
    return offs.some((o) => o.dst !== null) ? t("tzManySummer", args) : t("tzMany", args);
  }

  const plugs = countryPlugs(country.code);
  const fit = plugs ? israeliPlugFit(plugs.types) : null;

  /** Regions come from the dataset in English; translate the ones we know. */
  function regionName(name: string): string {
    const key = `regions.${name.toLowerCase().replace(/[^a-z]+/g, "_")}`;
    return t.has(key) ? t(key) : name;
  }

  return (
    <article className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <Link href="/know-before" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
        {t("backToList")}
      </Link>

      <header className="mt-4 flex items-center gap-4">
        <CountryFlag code={country.code} size={48} />
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">
            {name}
            {local && (
              <span className="ms-3 text-xl font-normal text-muted-foreground" dir="auto">
                / {local}
              </span>
            )}
          </h1>
          {demo && <Badge variant="secondary" className="mt-2">{t("demoBadge")}</Badge>}
        </div>
      </header>
      <p className="mt-3 text-muted-foreground">{t("countryIntro", { country: name })}</p>

      <section className="mt-10" aria-labelledby="facts-title">
        <h2 id="facts-title" className="text-xl font-semibold">
          {t("facts")}
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {facts.map(({ key, icon: Icon, value, inherit }) => (
            // dl > div may hold only dt/dd, so the icon sits inside the dt, positioned in the gutter.
            <div key={key} className="relative min-h-[4.5rem] rounded-md border bg-card p-4 ps-[4.25rem]">
              <dt className="text-sm text-muted-foreground">
                <span aria-hidden className="absolute start-4 top-4 grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                {t(key)}
              </dt>
              <dd className="min-w-0 font-medium" dir={inherit ? undefined : "auto"}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="plug-title">
        <h2 id="plug-title" className="flex items-center gap-2 text-xl font-semibold">
          <Plug className="size-5 text-sunset" aria-hidden />
          {t("plug")}
        </h2>
        {plugs ? (
          <div className="mt-4 rounded-md border bg-card p-4">
            <p className="text-sm text-muted-foreground">{t("plugLooks")}</p>
            <ul className="mt-3 flex flex-wrap gap-4">
              {plugs.types.map((type) => (
                <li key={type} className="flex flex-col items-center gap-1">
                  <SocketFace type={type} className="size-20" />
                  <span className="text-sm font-medium">{t("plugType", { type })}</span>
                </li>
              ))}
            </ul>
            <p className={fit === "adapter" ? "mt-4 font-semibold text-destructive" : "mt-4 font-semibold"}>
              {t(fit === "all" ? "plugFitsAll" : fit === "some" ? "plugFitsSome" : "plugAdapter")}
            </p>
            <p className="mt-2 text-sm">
              {t.rich("voltage", {
                voltage: plugs.voltage.map((v) => `${v}V`).join(" / "),
                frequency: plugs.frequency.map((f) => `${f}Hz`).join(" / "),
                n: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
              })}
              {lowVoltage(plugs.voltage) ? ` ${t("voltageLow")}` : ` ${t("voltageSame")}`}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("unknown")}</p>
        )}
      </section>

      <section className="mt-10" aria-labelledby="practical-title">
        <h2 id="practical-title" className="text-xl font-semibold">
          {t("practical")}
        </h2>
        {extras ? (
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Fact icon={Siren} label={t("emergency")}>
              <span className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <span>{t("emergencyGeneral")}</span><span className="font-semibold tabular-nums">{extras.emergency.general}</span>
                <span>{t("police")}</span><span className="font-semibold tabular-nums">{extras.emergency.police}</span>
                <span>{t("ambulance")}</span><span className="font-semibold tabular-nums">{extras.emergency.ambulance}</span>
                <span>{t("fire")}</span><span className="font-semibold tabular-nums">{extras.emergency.fire}</span>
              </span>
            </Fact>
            <Fact icon={Droplets} label={t("tapWater")}>
              {extras.tapWaterSafe === null ? t("tapWaterUnknown") : extras.tapWaterSafe ? t("tapWaterYes") : t("tapWaterNo")}
            </Fact>
            {extras.tippingNote && (
              <Fact icon={HandCoins} label={t("tipping")}>
                {extras.tippingNote[uiLocale] ?? extras.tippingNote.en}
              </Fact>
            )}
          </dl>
        ) : (
          <Card className="mt-4 border-dashed">
            <CardContent className="pt-6 text-sm text-muted-foreground">{t("extrasOnlyDemo")}</CardContent>
          </Card>
        )}
      </section>

      <section className="mt-10" aria-labelledby="official-title">
        <h2 id="official-title" className="text-xl font-semibold">
          {t("official")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("officialNote")}</p>
        <ul className="mt-4 space-y-2">
          {officialLinks.map(({ key, href }) => (
            <li key={key}>
              <ExternalLink href={href}>{t(key)}</ExternalLink>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-12 border-t pt-4 text-xs text-muted-foreground">
        <p>
          <span className="font-medium">{t("sources")}:</span> {t("sourcesText")}
        </p>
        {extras && (
          <ul className="mt-1 flex flex-wrap gap-x-3">
            {extras.sources.map((s) => (
              <li key={s}>
                <a href={s} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  {new URL(s).hostname}
                </a>
              </li>
            ))}
          </ul>
        )}
      </footer>
    </article>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Coins; label: string; children: React.ReactNode }) {
  return (
    <div className="relative min-h-[4.5rem] rounded-md border bg-card p-4 ps-[4.25rem]">
      <dt className="text-sm text-muted-foreground">
        <span aria-hidden className="absolute start-4 top-4 grid size-10 place-items-center rounded-lg bg-sunset/15 text-sunset">
          <Icon className="size-5" />
        </span>
        {label}
      </dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}
