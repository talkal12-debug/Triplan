import type { Metadata } from "next";
import { shareMeta } from "@/lib/share-meta";
import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getCountriesLite } from "@/lib/data/countries-lite";
import { PartnersShell } from "@/components/partners/page-shell";
import { PartnersHub } from "@/components/partners/partners-hub";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners" });
  return { title: t("title"), description: t("intro"), ...shareMeta({ locale, title: t("title"), description: t("intro") }) };
}

/** The travel-partner board. The page is static; who is signed in is read on the client. */
export default async function PartnersPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners");
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  return (
    <PartnersShell title={t("title")} intro={t("intro")} back={false} hero>
      <Suspense>
        <PartnersHub countries={getCountriesLite(uiLocale)} />
      </Suspense>
    </PartnersShell>
  );
}
