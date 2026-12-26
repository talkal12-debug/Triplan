import { getTranslations } from "next-intl/server";
import { ArrowRight, UsersRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageMessages } from "@/i18n/page-messages";

/** Common frame of the partner pages: title, back link, the safety reminder, the client messages. */
export async function PartnersShell({ title, intro, back = true, hero = false, children }: { title: string; intro?: string; back?: boolean; hero?: boolean; children: React.ReactNode }) {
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
        {hero ? (
          // The board's own page: a headline that stands out, like the home page's.
          <header className="flex items-start gap-4">
            <span aria-hidden className="bg-golden mt-1 grid size-14 shrink-0 place-items-center rounded-2xl shadow-[0_8px_20px_-8px_oklch(0.65_0.2_35/0.8)] sm:size-16">
              <UsersRound className="size-7 text-white sm:size-8" strokeWidth={2.2} />
            </span>
            <div>
              <h1 className="font-display text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">{title}</h1>
              {intro && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{intro}</p>}
            </div>
          </header>
        ) : (
          <>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h1>
            {intro && <p className="mt-2 text-muted-foreground">{intro}</p>}
          </>
        )}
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
