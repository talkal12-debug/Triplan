import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PartnersShell } from "@/components/partners/page-shell";
import { Chat } from "@/components/partners/chat";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners.chat" });
  return { title: t("title"), robots: { index: false } };
}

export default async function PartnerChatPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.chat");
  return (
    <PartnersShell title={t("title")}>
      <Chat id={id} />
    </PartnersShell>
  );
}
