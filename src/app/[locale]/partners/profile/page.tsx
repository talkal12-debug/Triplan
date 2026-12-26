import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PartnersShell } from "@/components/partners/page-shell";
import { PartnerProfileForm } from "@/components/partners/profile-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners.profile" });
  return { title: t("title"), robots: { index: false } };
}

export default async function PartnerProfilePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.profile");
  return (
    <PartnersShell title={t("title")}>
      <PartnerProfileForm />
    </PartnersShell>
  );
}
