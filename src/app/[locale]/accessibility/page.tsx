import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { LEGAL_UPDATED, SITE_CONTACT } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "accessibility" });
  return { title: t("title") };
}

const done = [
  "menu",
  "keyboard",
  "screenReader",
  "contrast",
  "languages",
  "zoom",
  "motion",
  "reorder",
  "needs",
] as const;
const limits = ["map", "content", "partners"] as const;

/** Accessibility statement (הצהרת נגישות), as Israeli regulations ask: level, what was done, gaps, contact. */
export default async function AccessibilityPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("accessibility");
  const format = await getFormatter();
  const date = format.dateTime(new Date(LEGAL_UPDATED), { dateStyle: "long" });

  return (
    <article className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("updated", { date })}
      </p>
      <p className="mt-6 leading-relaxed">{t("intro")}</p>

      <section className="mt-8" aria-labelledby="a11y-done">
        <h2 id="a11y-done" className="text-xl font-semibold">
          {t("done.title")}
        </h2>
        <ul className="mt-2 list-disc space-y-2 ps-5 leading-relaxed text-muted-foreground">
          {done.map((k) => (
            <li key={k}>{t(`done.${k}`)}</li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="a11y-check">
        <h2 id="a11y-check" className="text-xl font-semibold">
          {t("check.title")}
        </h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {t("check.body", { date })}
        </p>
      </section>

      <section className="mt-8" aria-labelledby="a11y-limits">
        <h2 id="a11y-limits" className="text-xl font-semibold">
          {t("limits.title")}
        </h2>
        <ul className="mt-2 list-disc space-y-2 ps-5 leading-relaxed text-muted-foreground">
          {limits.map((k) => (
            <li key={k}>{t(`limits.${k}`)}</li>
          ))}
        </ul>
      </section>

      <section
        className="mt-8 rounded-2xl border bg-card p-5 shadow-soft"
        aria-labelledby="a11y-contact"
      >
        <h2 id="a11y-contact" className="text-xl font-semibold">
          {t("contact.title")}
        </h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {t("contact.body")}
        </p>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted-foreground">{t("contact.name")}:</dt>
            <dd className="font-medium">
              {locale === "he" ? SITE_CONTACT.name : SITE_CONTACT.nameLatin}
            </dd>
          </div>
          {SITE_CONTACT.email && (
            <div className="flex gap-2">
              <dt className="text-muted-foreground">{t("contact.email")}:</dt>
              <dd>
                <a
                  href={`mailto:${SITE_CONTACT.email}`}
                  className="font-medium underline underline-offset-2"
                  dir="ltr"
                >
                  {SITE_CONTACT.email}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </section>
    </article>
  );
}
