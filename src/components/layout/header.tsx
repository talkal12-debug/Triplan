"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, PlaneTakeoff, Sparkles } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { navItems, isActivePath } from "./nav-items";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";
import { AccessibilityMenu } from "./accessibility-menu";
import { UserMenu } from "@/components/auth/user-menu";
import { PartnersUnreadBadge } from "@/components/partners/unread-badge";

export function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Over the home page's photo hero the bar is clear glass with white text; it turns solid on scroll.
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isHome]);
  const clear = isHome && !scrolled;

  return (
    <header
      data-clear={clear || undefined}
      className={cn(
        "sticky top-0 z-40 transition-[background-color,border-color,box-shadow,color] duration-300",
        clear
          ? "border-b border-transparent bg-transparent text-white [&_[data-slot=button]]:text-white [&_[data-slot=button]:hover]:bg-white/15"
          : "border-b border-foreground/8 bg-background/80 shadow-[0_1px_0_oklch(0_0_0/0.02),0_8px_24px_-16px_oklch(0.2_0.03_255/0.25)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span aria-hidden className="bg-golden grid size-9 place-items-center rounded-xl shadow-[0_6px_16px_-6px_oklch(0.65_0.2_35/0.8)] transition-transform duration-300 group-hover:-rotate-6">
            <PlaneTakeoff className="size-[18px] text-white rtl:-scale-x-100" strokeWidth={2.2} />
          </span>
          <span className="font-display text-[1.45rem] font-extrabold leading-none tracking-tight" dir="ltr">
            Trip<span className={clear ? "text-sunset" : "text-primary"}>Zazu</span>
          </span>
        </Link>

        <nav aria-label={t("mainNav")} className="hidden items-center gap-1 md:flex">
          {navItems.map(({ href, key }) => {
            const active = isActivePath(pathname, href);
            return (
              <Link
                key={key}
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  clear
                    ? active
                      ? "bg-white/20 text-white"
                      : "text-white/85 hover:bg-white/10 hover:text-white"
                    : active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {t(key)}
                {key === "partners" && <PartnersUnreadBadge />}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          {/* The one thing the site is for, one click away on every page (the wizard itself excepted). */}
          {!pathname.startsWith("/plan") && (
            <Button asChild size="sm" className="bg-golden me-1 hidden h-9 rounded-full px-4 text-white shadow-sm hover:opacity-90 lg:inline-flex">
              <Link href="/plan">
                <Sparkles aria-hidden />
                {t("cta")}
              </Link>
            </Button>
          )}
          <AccessibilityMenu />
          <UserMenu />
          <LocaleSwitcher />
          {/* On phones the theme switch sits in the menu, to leave room for the accessibility button. */}
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 md:hidden"
                aria-label={t("openMenu")}
              >
                <Menu className="size-5" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="end" className="w-72">
              <SheetHeader>
                <SheetTitle>{t("menuTitle")}</SheetTitle>
              </SheetHeader>
              <nav aria-label={t("mainNav")} className="flex flex-col gap-1 px-4">
                {navItems.map(({ href, key, icon: Icon }) => {
                  const active = isActivePath(pathname, href);
                  return (
                    <Link
                      key={key}
                      href={href}
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-base font-medium transition-colors hover:bg-muted",
                        active ? "bg-muted text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      {t(key)}
                      {key === "partners" && <PartnersUnreadBadge />}
                    </Link>
                  );
                })}
                <Link
                  href="/disclosure"
                  onClick={() => setOpen(false)}
                  className="mt-2 min-h-11 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
                >
                  {t("disclosure")}
                </Link>
                <div className="mt-2 px-1">
                  <ThemeToggle />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
