import { getTranslations } from "next-intl/server";
import { PlaneTakeoff } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { navItems } from "./nav-items";
import { ConsentSettingsButton } from "./consent-banner";
import { travelpayoutsDriveEnabled } from "@/lib/travelpayouts-drive";

/** Night-sea footer: the brand and its one-line promise, the main links, and the small print. */
export async function Footer() {
  const t = await getTranslations("footer");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const year = new Date().getFullYear();
  return (
    <footer className="relative isolate mt-12 overflow-hidden bg-ink text-ink-foreground print:hidden">
      <div aria-hidden className="absolute -top-32 end-[-5%] -z-10 size-80 rounded-full bg-[oklch(0.62_0.2_32/0.18)] blur-[100px]" />
      <div className="mx-auto w-full max-w-6xl px-4 pt-14 pb-24 sm:px-6 md:pb-10">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-white/40">
              <span aria-hidden className="bg-golden grid size-9 place-items-center rounded-xl">
                <PlaneTakeoff className="size-[18px] text-white rtl:-scale-x-100" strokeWidth={2.2} />
              </span>
              <span className="font-display text-[1.45rem] font-extrabold leading-none tracking-tight" dir="ltr">
                Trip<span className="text-sunset">Zazu</span>
              </span>
            </Link>
            <p className="mt-4 text-white/65">{tc("tagline")}</p>
          </div>
          <nav aria-label={tn("mainNav")}>
            <ul className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm">
              {navItems.map(({ href, key }) => (
                <li key={key}>
                  <Link href={href} prefetch={false} className="text-white/75 transition-colors hover:text-white">
                    {tn(key)}
                  </Link>
                </li>
              ))}
              {(["disclosure", "privacy", "accessibility"] as const).map((key) => (
                <li key={key}>
                  <Link href={`/${key}`} prefetch={false} className="text-white/75 transition-colors hover:text-white">
                    {tn(key)}
                  </Link>
                </li>
              ))}
              <li>
                <ConsentSettingsButton
                  enabled={travelpayoutsDriveEnabled()}
                  className="text-start text-white/75 transition-colors hover:text-white"
                />
              </li>
            </ul>
          </nav>
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row sm:justify-between">
          <p>{t("rights", { year })}</p>
          <p>{t("madeWith")}</p>
        </div>
      </div>
    </footer>
  );
}
