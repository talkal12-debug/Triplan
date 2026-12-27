import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { shareMeta } from "@/lib/share-meta";
import { ArrowLeft, ArrowRight, CloudOff, Eye, Users } from "lucide-react";
import { hasLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { FadeIn } from "@/components/motion/fade-in";
import { Hero } from "@/components/home/hero";
import { catalogueCounts, offbeatPicks, popularPicks, heroPicks, showcase, type Showcase } from "@/lib/data/showcase";
import { wikiThumb } from "@/lib/images";
import { sampleDay } from "@/lib/data/sample-day";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

/** The link preview shows the first hero photo (Cappadocia's balloons). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "common" });
  return shareMeta({ locale, title: t("appName"), description: t("tagline"), image: showcase(heroPicks, uiLocale)[0]?.image });
}

/** Rebuilt at most hourly, so the sample day in the hero turns over each day. */
export const revalidate = 3600;

const features = [
  { key: "fit", icon: Users },
  { key: "honest", icon: Eye },
  { key: "offline", icon: CloudOff },
] as const;

function Arrow({ className }: { className?: string }) {
  return (
    <>
      <ArrowRight className={cn("rtl:hidden", className)} aria-hidden />
      <ArrowLeft className={cn("ltr:hidden", className)} aria-hidden />
    </>
  );
}

/**
 * Home: a full-bleed photo hero with a sample day, the catalogue in numbers, a bento of
 * well-known destinations and a row of lesser-known ones that open the wizard already filled in, the promises on a night-sea
 * band, and one last golden call to action.
 */
export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const slides = showcase(heroPicks, uiLocale);
  const popular = showcase(popularPicks, uiLocale);
  const offbeat = showcase(offbeatPicks, uiLocale);
  const counts = catalogueCounts();
  const stats = [
    { value: `${counts.countries}+`, label: t("stats.countries") },
    { value: `${counts.places}+`, label: t("stats.places") },
    { value: String(routing.locales.length), label: t("stats.languages") },
    { value: t("stats.minutesValue"), label: t("stats.minutes") },
  ];

  return (
    <>
      <Hero slides={slides} sample={sampleDay(new Date(), uiLocale)} />

      {/* The catalogue in numbers, floating over the hero's edge */}
      <section className="relative z-10 mx-auto -mt-16 w-full max-w-5xl px-4 sm:px-6" aria-label={t("stats.label")}>
        <dl className="grid grid-cols-2 overflow-hidden rounded-3xl bg-card shadow-lift ring-1 ring-foreground/5 sm:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("px-6 py-7 text-center", i % 2 === 1 && "border-s", i >= 2 && "border-t sm:border-t-0", i >= 1 && "sm:border-s")}>
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="display block text-4xl text-primary sm:text-5xl" dir="ltr">
                  {s.value}
                </span>
                <span className="mt-2 block text-sm text-muted-foreground">{s.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Destinations: the famous ones, then a row of lesser-known ones, so it is clear there is a bit of everything */}
      {popular.length + offbeat.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6" aria-labelledby="dest-title">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="dest-title" className="display text-4xl sm:text-5xl">
                {t("destinations.title")}
              </h2>
              <p className="mt-3 max-w-xl text-lg text-muted-foreground">{t("destinations.subtitle")}</p>
            </div>
            <Link href="/gallery" className="group inline-flex shrink-0 items-center gap-2 font-semibold text-primary hover:underline underline-offset-4">
              {t("ctaSecondary")}
              <Arrow className="size-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
            </Link>
          </div>
          {popular.length > 0 && (
            <>
              <h3 className="mt-10 font-display text-2xl font-bold">{t("destinations.popular")}</h3>
              <ul className="mt-4 grid auto-rows-[220px] grid-cols-2 gap-4 lg:auto-rows-[260px] lg:grid-cols-4">
                {popular.map((d, i) => (
                  <DestinationTile key={d.slug} d={d} i={i} big={i === 0} />
                ))}
              </ul>
            </>
          )}
          {offbeat.length > 0 && (
            <>
              <h3 className="mt-12 font-display text-2xl font-bold">{t("destinations.offbeat")}</h3>
              <ul className="mt-4 grid auto-rows-[220px] grid-cols-2 gap-4 lg:auto-rows-[260px] lg:grid-cols-4">
                {offbeat.map((d, i) => (
                  <DestinationTile key={d.slug} d={d} i={i} big={false} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {/* Promises, on the night-sea band */}
      <section className="relative isolate overflow-hidden bg-ink py-24 text-ink-foreground" aria-labelledby="features-title">
        <div aria-hidden className="absolute -top-40 start-[-10%] -z-10 size-[36rem] rounded-full bg-[oklch(0.62_0.2_32/0.28)] blur-[120px]" />
        <div aria-hidden className="absolute -bottom-48 end-[-10%] -z-10 size-[32rem] rounded-full bg-[oklch(0.78_0.15_70/0.2)] blur-[120px]" />
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-sunset">{t("featuresEyebrow")}</p>
            <h2 id="features-title" className="display mt-3 text-4xl sm:text-5xl">
              {t("featuresTitle")}
            </h2>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {features.map(({ key, icon: Icon }, i) => (
              <FadeIn key={key} delay={i * 0.1} className="rounded-3xl bg-white/[0.04] p-7 ring-1 ring-white/10 backdrop-blur transition-colors hover:bg-white/[0.07]">
                <span className="bg-golden grid size-12 place-items-center rounded-2xl text-white">
                  <Icon className="size-6" strokeWidth={1.8} aria-hidden />
                </span>
                <h3 className="mt-6 font-display text-2xl font-bold">{t(`features.${key}.title`)}</h3>
                <p className="mt-3 leading-relaxed text-white/70">{t(`features.${key}.body`)}</p>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Last call */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-24 pb-12 sm:px-6">
        <div className="bg-golden relative isolate overflow-hidden rounded-[2rem] px-6 py-16 text-center text-white shadow-lift sm:px-16 sm:py-20">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_0%,oklch(1_0_0/0.28),transparent_45%),radial-gradient(circle_at_90%_100%,oklch(0.3_0.1_20/0.35),transparent_50%)]" />
          <h2 className="display text-balance text-4xl sm:text-6xl">{t("ctaBand.title")}</h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-white/90">{t("ctaBand.body")}</p>
          <Link
            href="/plan"
            className="group mt-9 inline-flex h-14 items-center gap-2.5 rounded-full bg-white px-8 text-lg font-semibold text-[oklch(0.45_0.18_32)] shadow-xl transition-transform hover:scale-[1.03] focus-visible:ring-4 focus-visible:ring-white/60 outline-none"
          >
            {t("cta")}
            <Arrow className="size-5 transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
          </Link>
        </div>
      </section>
    </>
  );
}

/** A destination photo that opens the wizard with that place already picked. */
function DestinationTile({ d, i, big }: { d: Showcase; i: number; big: boolean }) {
  return (
    <FadeIn as="li" delay={i * 0.06} className={cn(big && "col-span-2 row-span-2")}>
      <Link href={d.href} className="group relative block size-full overflow-hidden rounded-3xl bg-muted shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-ring/50">
        {/* eslint-disable-next-line @next/next/no-img-element -- Wikimedia thumbnails are pre-sized */}
        <img
          // Anonymous CORS fetch: Wikimedia's cookies are neither sent nor stored.
          crossOrigin="anonymous"
          src={wikiThumb(d.image.url, big ? 1280 : 500)}
          srcSet={(big ? [960, 1280, 1920] : [500, 960]).map((w) => `${wikiThumb(d.image.url, w)} ${w}w`).join(", ")}
          sizes={big ? "(max-width: 1024px) 100vw, 50vw" : "(max-width: 1024px) 50vw, 25vw"}
          alt={d.name}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
          <span className="min-w-0">
            <span className={cn("block font-display font-bold leading-tight", big ? "text-3xl sm:text-4xl" : "text-xl")}>{d.name}</span>
            <span className="mt-1 block text-sm text-white/75">{d.country}</span>
          </span>
          <span className="glass grid size-10 shrink-0 translate-y-2 place-items-center rounded-full opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
            <Arrow className="size-4" />
          </span>
        </span>
      </Link>
    </FadeIn>
  );
}
