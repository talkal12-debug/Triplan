import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PartnersShell } from "@/components/partners/page-shell";
import { PartnersAdmin } from "@/components/partners/admin";

type Props = { params: Promise<{ locale: string }> };

export const metadata: Metadata = { robots: { index: false } };

/** Moderation queue. The page is a shell; the API answers only the addresses in ADMIN_EMAILS. */
export default async function PartnersAdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.admin");
  return (
    <PartnersShell title={t("title")}>
      <PartnersAdmin />
    </PartnersShell>
  );
}
