import { getTranslations } from "next-intl/server";
import { FlaskConical } from "lucide-react";
import { isDemoMode } from "@/lib/env";

/**
 * A note for the developer running the app locally without API keys. Visitors of the live site
 * never see it: to them it read as "this site is not real yet" on every page.
 */
export async function DemoBanner() {
  if (process.env.NODE_ENV === "production" || !isDemoMode()) return null;
  const t = await getTranslations("common");
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-foreground/10 bg-muted px-4 py-1.5 text-center text-[11px] tracking-wide text-muted-foreground"
    >
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      <span>{t("demoBanner")}</span>
    </div>
  );
}
