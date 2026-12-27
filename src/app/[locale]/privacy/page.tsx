import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LEGAL_UPDATED, SITE_CONTACT } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "privacy" });
  return { title: t("title") };
}

const sections = ["local", "account", "sharing", "partners", "planning", "booking"] as const;
const services = ["vercel", "analytics", "neon", "resend", "google", "media", "travelpayouts"] as const;
const cookies = [
  { name: "NEXT_LOCALE", key: "locale" },
  { name: "authjs.*", key: "auth" },
  { name: "am_user_session", key: "drive" },
] as const;

/** Privacy policy in plain language. Keep it in step with what the code actually stores and sends. */
export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("privacy");
  const format = await getFormatter();
  const mail = (
    <a href={`mailto:${SITE_CONTACT.email}`} className="font-medium text-foreground underline underline-offset-2" dir="ltr">
      {SITE_CONTACT.email}
    </a>
  );

  return (
    <article className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("updated", { date: format.dateTime(new Date(LEGAL_UPDATED), { dateStyle: "long" }) })}</p>
      <p className="mt-6 leading-relaxed">{t("intro")}</p>

      {sections.map((s) => (
        <section key={s} className="mt-8" aria-labelledby={`privacy-${s}`}>
          <h2 id={`privacy-${s}`} className="text-xl font-semibold">
            {t(`${s}.title`)}
          </h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">{t(`${s}.body`)}</p>
          {s === "booking" && (
            <p className="mt-2 text-sm">
              <Link href="/disclosure" className="font-medium underline underline-offset-2">
                {t("booking.link")}
              </Link>
            </p>
          )}
        </section>
      ))}

      <section className="mt-8" aria-labelledby="privacy-services">
        <h2 id="privacy-services" className="text-xl font-semibold">
          {t("services.title")}
        </h2>
        <ul className="mt-2 list-disc space-y-2 ps-5 leading-relaxed text-muted-foreground">
          {services.map((s) => (
            <li key={s}>{t(`services.${s}`)}</li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="privacy-cookies">
        <h2 id="privacy-cookies" className="text-xl font-semibold">
          {t("cookies.title")}
        </h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">{t("cookies.intro")}</p>
        <div className="mt-4 overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">{t("cookies.title")}</caption>
            <thead className="bg-muted/60 text-start">
              <tr>
                <th scope="col" className="p-3 text-start font-semibold">{t("cookies.colName")}</th>
                <th scope="col" className="p-3 text-start font-semibold">{t("cookies.colPurpose")}</th>
                <th scope="col" className="p-3 text-start font-semibold">{t("cookies.colKind")}</th>
              </tr>
            </thead>
            <tbody>
              {cookies.map((c) => (
                <tr key={c.key} className="border-t align-top">
                  <th scope="row" className="p-3 text-start font-mono text-xs font-normal" dir="ltr">
                    {c.name}
                  </th>
                  <td className="p-3 text-muted-foreground">{t(`cookies.${c.key}.purpose`)}</td>
                  <td className="p-3">{t(`cookies.${c.key}.kind`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("cookies.change")}</p>
      </section>

      <section className="mt-8" aria-labelledby="privacy-rights">
        <h2 id="privacy-rights" className="text-xl font-semibold">
          {t("rights.title")}
        </h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {t.rich("rights.body", {
            profile: (chunks) => (
              <Link href="/profile" className="font-medium text-foreground underline underline-offset-2">
                {chunks}
              </Link>
            ),
          })}
          {SITE_CONTACT.email && (
            <>
              {" "}
              {t("rights.contact")} {mail}
            </>
          )}
        </p>
      </section>

      <section className="mt-8" aria-labelledby="privacy-changes">
        <h2 id="privacy-changes" className="text-xl font-semibold">
          {t("changes.title")}
        </h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">{t("changes.body")}</p>
      </section>
    </article>
  );
}
