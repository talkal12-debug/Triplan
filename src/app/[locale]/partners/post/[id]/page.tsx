import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PartnersShell } from "@/components/partners/page-shell";
import { PostDetail } from "@/components/partners/post-detail";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partners.detail" });
  return { title: t("title"), robots: { index: false } };
}

/** One post. Signed-in members only, through the API; nothing about it is in the HTML. */
export default async function PartnerPostPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("partners.detail");
  return (
    <PartnersShell title={t("title")}>
      <PostDetail id={id} />
    </PartnersShell>
  );
}
