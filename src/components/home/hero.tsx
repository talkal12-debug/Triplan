import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight, Check, Clock, Footprints, MapPin, Sparkles, Sun, UsersRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { wikiThumb } from "@/lib/images";
import type { Showcase } from "@/lib/data/showcase";

/** Seconds each photo holds the stage; the CSS loop (hero-fade, 42 s) assumes six of them. */
const HOLD = 7;

/**
 * Full-bleed hero: real destination photos crossfading behind one big promise, with a frosted
 * sample day floating beside it so the product is visible before the first click. Pulled up under
 * the sticky header (which turns transparent over it, see Header).
 */
export async function Hero({ slides }: { slides: Showcase[] }) {
  const t = await getTranslations("home");
  const tc = await getTranslations("common");
  const tn = await getTranslations("nav");
  const previewItems = ["1", "2", "3", "4"] as const;

  return (
    <section className="relative isolate -mt-16 flex min-h-[100svh] flex-col overflow-hidden bg-ink text-white">
      {/* Photos */}
      <div className="absolute inset-0 -z-20" aria-hidden>
        {slides.map((s, i) => (
          <div key={s.slug} className="hero-slide absolute inset-0" style={{ animationDelay: `${i * HOLD - 1.5}s` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Wikimedia thumbnails are pre-sized */}
            <img
              // Anonymous CORS fetch: Wikimedia's cookies are neither sent nor stored.
              crossOrigin="anonymous"
              src={wikiThumb(s.image.url, 1920)}
              srcSet={[960, 1280, 1920].map((w) => `${wikiThumb(s.image.url, w)} ${w}w`).join(", ")}
              sizes="100vw"
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              className="size-full object-cover"
            />
          </div>
        ))}
      </div>
      {/* Legibility: dark from the bottom and from the text side, a warm tint on top. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/35 to-ink/45" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/75 via-ink/25 to-transparent rtl:bg-gradient-to-l" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,oklch(0.7_0.18_45/0.25),transparent_60%)]" aria-hidden />

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 pt-28 pb-44 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium text-white/95">
            <Sparkles className="size-4 text-sunset" aria-hidden />
            {t("eyebrow")}
          </p>
          <h1 className="display mt-7 text-balance text-5xl sm:text-6xl xl:text-7xl">
            {t("heroTitle")}
            <span className="text-golden block pb-2">{t("heroTitleAccent")}</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-white/85 sm:text-xl">{t("heroSubtitle")}</p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/plan"
              className="bg-golden group inline-flex h-14 items-center justify-center gap-2.5 rounded-full px-8 text-lg font-semibold text-white shadow-[0_10px_40px_-8px_oklch(0.65_0.2_35/0.8)] transition-all hover:scale-[1.03] hover:shadow-[0_14px_50px_-8px_oklch(0.7_0.2_40/0.95)] focus-visible:ring-4 focus-visible:ring-white/50 outline-none"
            >
              {t("cta")}
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-1 rtl:hidden" aria-hidden />
              <ArrowLeft className="size-5 transition-transform group-hover:-translate-x-1 ltr:hidden" aria-hidden />
            </Link>
            <Link
              href="/gallery"
              className="glass inline-flex h-14 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/50 outline-none"
            >
              {t("ctaSecondary")}
            </Link>
            <Link
              href="/partners"
              className="glass inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-base font-medium text-white transition-colors hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/50 outline-none"
            >
              <UsersRound className="size-5 text-sunset" aria-hidden />
              {tn("partners")}
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
            {(["free", "noSignup", "offline"] as const).map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <Check className="size-4 text-sunset" aria-hidden />
                {t(`trust.${k}`)}
              </li>
            ))}
          </ul>
        </div>

        {/* A sample day, as the plan view shows it */}
        <div className="hidden lg:col-span-5 lg:block" aria-hidden>
          <div className="float-slow glass-dark rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-white/60">{t("preview.label")}</p>
                <p className="mt-1 font-display text-xl font-bold">{t("preview.title")}</p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm">
                <Sun className="size-4 text-sunset" />
                {t("preview.weather")}
              </span>
            </div>
            <ol className="mt-5 space-y-2.5">
              {previewItems.map((k, i) => (
                <li key={k} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 text-sm font-semibold tabular-nums" dir="ltr">
                    {t(`preview.items.${k}.time`)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t(`preview.items.${k}.name`)}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-white/65">
                      {i % 2 === 0 ? <Footprints className="size-3.5" /> : <Clock className="size-3.5" />}
                      {t(`preview.items.${k}.tag`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs text-white/70">
              <span className="flex items-center gap-1.5">
                <Footprints className="size-3.5" />
                {t("preview.walk")}
              </span>
              <span className="bg-golden rounded-full px-2.5 py-0.5 font-semibold text-white">{t("preview.badge")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Which photo this is: each caption fades with its slide, and links to planning that place. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-24">
        <div className="relative mx-auto h-10 w-full max-w-6xl px-4 sm:px-6">
          {slides.map((s, i) => (
            <div key={s.slug} className="hero-slide absolute inset-y-0 start-4 flex items-center gap-3 sm:start-6" style={{ animationDelay: `${i * HOLD - 1.5}s` }}>
              <Link
                href={s.href}
                className="glass pointer-events-auto inline-flex items-center gap-2 rounded-full py-2 ps-3 pe-4 text-sm font-medium text-white transition-colors hover:bg-white/25"
              >
                <MapPin className="size-4 text-sunset" aria-hidden />
                {s.name} · {s.country}
              </Link>
              {s.image.page && (
                <a href={s.image.page} target="_blank" rel="noopener noreferrer" className="pointer-events-auto text-[11px] text-white/55 hover:text-white/90 hover:underline">
                  {tc("photoCredit")}
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
