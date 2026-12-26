import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PartnersShell } from "@/components/partners/page-shell";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners.rules" });
  return { title: t("title") };
}

const rules = ["adults", "honest", "respect", "noCommercial", "noPersonal", "report"] as const;
const tips = ["public", "tell", "own", "money", "trust", "leave"] as const;
const how = ["visible", "hidden", "reports", "delete"] as const;

/** Community rules and safety tips for meeting other travellers. Users accept these before posting. */
export default async function PartnersSafetyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.rules");
  const section = (id: string, keys: readonly string[]) => (
    <section className="mt-8" aria-labelledby={`rules-${id}`}>
      <h2 id={`rules-${id}`} className="text-xl font-semibold">
        {t(`${id}.title`)}
      </h2>
      <ul className="mt-2 list-disc space-y-2 ps-5 leading-relaxed text-muted-foreground">
        {keys.map((k) => (
          <li key={k}>{t(`${id}.${k}`)}</li>
        ))}
      </ul>
    </section>
  );
  return (
    <PartnersShell title={t("title")} intro={t("intro")}>
      {section("rules", rules)}
      {section("tips", tips)}
      {section("how", how)}
      <p className="mt-8 rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-sm leading-relaxed">{t("disclaimer")}</p>
    </PartnersShell>
  );
}
