"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Accessibility, RotateCcw, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Floating accessibility button (the familiar symbol Israeli sites carry) with a few display
 * options and the link to the accessibility statement. The options are plain classes on <html>
 * (see the a11y-* rules in globals.css); they add to the site's own accessibility, they do not
 * replace it. Saved on this device only.
 */
const KEY = "tripzazu:a11y";
type Prefs = { text: 0 | 1 | 2; contrast: boolean; links: boolean; motion: boolean };
const DEFAULTS: Prefs = { text: 0, contrast: false, links: false, motion: false };

function read(): Prefs {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
  } catch {
    return DEFAULTS;
  }
}

function apply(p: Prefs) {
  const c = document.documentElement.classList;
  c.toggle("a11y-text-1", p.text === 1);
  c.toggle("a11y-text-2", p.text === 2);
  c.toggle("a11y-contrast", p.contrast);
  c.toggle("a11y-links", p.links);
  c.toggle("a11y-motion", p.motion);
}

export function AccessibilityMenu() {
  const t = useTranslations("a11yMenu");
  const glyph = useLocale() === "he" ? "א" : "A";
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const panelId = useId();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = read();
    setPrefs(p);
    apply(p);
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const update = (patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      apply(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // storage blocked: the choice holds for this page
      }
      return next;
    });
  };

  const option = "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-start text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50";
  const pressed = "border-primary bg-primary/10 font-semibold";

  return (
    // Lives in the header, on every page: a floating button covered the wizard's and the trip's own
    // buttons on phones. The panel drops down under the header.
    <div className="relative print:hidden">
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className="fixed inset-x-3 top-[4.25rem] z-[60] max-h-[calc(100dvh-10rem)] overflow-y-auto rounded-2xl border bg-background p-4 text-foreground shadow-lift md:absolute md:inset-x-auto md:top-12 md:end-0 md:w-72"
        >
          <div className="flex items-center justify-between">
            <h2 id={titleId} className="font-semibold">
              {t("title")}
            </h2>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
              className="grid size-8 place-items-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label={t("close")}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <fieldset className="mt-3">
            <legend className="text-sm text-muted-foreground">{t("textSize")}</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={prefs.text === n}
                  onClick={() => update({ text: n })}
                  className={cn(option, "justify-center", prefs.text === n && pressed)}
                >
                  <span aria-hidden style={{ fontSize: `${0.85 + n * 0.15}rem` }}>
                    {glyph}
                  </span>
                  <span className="sr-only">{t(`sizes.${n}`)}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-3 space-y-1.5">
            {(["contrast", "links", "motion"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={prefs[k]} onClick={() => update({ [k]: !prefs[k] })} className={cn(option, prefs[k] && pressed)}>
                {t(k)}
                <span aria-hidden className={cn("size-2.5 rounded-full border", prefs[k] ? "border-primary bg-primary" : "border-muted-foreground")} />
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3 text-sm">
            <Link href="/accessibility" className="font-medium underline underline-offset-2" onClick={() => setOpen(false)}>
              {t("statement")}
            </Link>
            <button type="button" onClick={() => update(DEFAULTS)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
              <RotateCcw className="size-3.5" aria-hidden />
              {t("reset")}
            </button>
          </div>
        </div>
      )}

      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t("open")}
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {/* The usual blue accessibility mark, so it is found at a glance. */}
        <span className="grid size-8 place-items-center rounded-full bg-[oklch(0.42_0.16_255)] text-white shadow-sm transition-transform hover:scale-105">
          <Accessibility className="size-5" aria-hidden />
        </span>
      </button>
    </div>
  );
}
