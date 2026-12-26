import type { Metadata } from "next";
import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getCountriesLite } from "@/lib/data/countries-lite";
import { PartnersShell } from "@/components/partners/page-shell";
import { PostForm } from "@/components/partners/post-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners.form" });
  return { title: t("title"), robots: { index: false } };
}

export default async function NewPartnerPostPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.form");
  const uiLocale = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  return (
    <PartnersShell title={t("title")} intro={t("intro")}>
      <Suspense>
        <PostForm countries={getCountriesLite(uiLocale)} />
      </Suspense>
    </PartnersShell>
  );
}
