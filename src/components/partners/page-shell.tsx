import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageMessages } from "@/i18n/page-messages";

/** Common frame of the partner pages: title, back link, the safety reminder, the client messages. */
export async function PartnersShell({ title, intro, back = true, children }: { title: string; intro?: string; back?: boolean; children: React.ReactNode }) {
  const t = await getTranslations("partners");
  return (
    <PageMessages namespaces={["partners"]}>
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        {back && (
          <Link href="/partners" className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline">
            <ArrowRight className="size-4 ltr:-scale-x-100" aria-hidden />
            {t("backToBoard")}
          </Link>
        )}
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h1>
        {intro && <p className="mt-2 text-muted-foreground">{intro}</p>}
        <div className="mt-6">{children}</div>
        <p className="mt-10 border-t pt-4 text-xs text-muted-foreground">
          {t("footerSafety")}{" "}
          <Link href="/partners/safety" className="text-primary underline underline-offset-2">
            {t("safetyLink")}
          </Link>
        </p>
      </div>
    </PageMessages>
  );
}
