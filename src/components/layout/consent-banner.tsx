"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Cookie } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  CONSENT_OPEN_EVENT,
  clearDriveCookies,
  readConsent,
  writeConsent,
  type ConsentChoice,
} from "@/lib/consent";

type Props = {
  /** Travelpayouts Drive script; null when Drive is off (then there is nothing to ask about). */
  driveSrc: string | null;
};

function loadDrive(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  s.setAttribute("data-cmp-ab", "2");
  document.head.appendChild(s);
}

/**
 * Asks once whether the affiliate-tracking script may load. Declining is as easy as accepting,
 * nothing optional runs before a choice, and the footer link reopens the question.
 */
export function ConsentBanner({ driveSrc }: Props) {
  const t = useTranslations("consent");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!driveSrc) return;
    const choice = readConsent();
    if (choice === "accepted") loadDrive(driveSrc);
    else if (choice === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, [driveSrc]);

  if (!driveSrc || !open) return null;

  const choose = (choice: ConsentChoice) => {
    const before = readConsent();
    writeConsent(choice);
    setOpen(false);
    if (choice === "accepted") loadDrive(driveSrc);
    // Withdrawing consent: drop the cookie and reload so the script already running is gone too.
    else if (before === "accepted") {
      clearDriveCookies();
      location.reload();
    }
  };

  return (
    <section
      role="region"
      aria-labelledby="consent-title"
      className="fixed start-[4.5rem] end-3 bottom-[5.5rem] z-50 mx-auto max-w-xl rounded-2xl md:inset-x-3 border bg-background/95 p-4 shadow-lift backdrop-blur md:bottom-4 print:hidden"
    >
      <div className="flex gap-3">
        <Cookie aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0">
          <h2 id="consent-title" className="font-semibold">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("body")}{" "}
            <Link href="/privacy" className="font-medium text-foreground underline underline-offset-2">
              {t("more")}
            </Link>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => choose("accepted")}>
              {t("accept")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => choose("declined")}>
              {t("decline")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Footer button that reopens the banner. Renders nothing when Drive is off. */
export function ConsentSettingsButton({ enabled, className }: { enabled: boolean; className?: string }) {
  const t = useTranslations("consent");
  if (!enabled) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      {t("settings")}
    </button>
  );
}
