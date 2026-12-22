"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { mobileNavItems, isActivePath } from "./nav-items";

/** Fixed bottom navigation for phones. Hidden from md: up. */
export function MobileNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("mobileNav")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground/8 bg-background/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_oklch(0.2_0.03_255/0.3)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid grid-cols-3">
        {mobileNavItems.map(({ href, key, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-primary/12")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
