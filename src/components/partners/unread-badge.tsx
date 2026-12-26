"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";

const POLL_MS = 60_000;

/** New requests and messages in the partner inbox, next to the nav item. Signed-in members only. */
export function PartnersUnreadBadge() {
  const { status } = useSession();
  const t = useTranslations("nav");
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (status !== "authenticated") return setCount(0);
    let alive = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/partners/unread")
        .then((r) => (r.ok ? r.json() : { unread: 0 }))
        .then((j: { unread?: number }) => alive && setCount(j.unread ?? 0))
        .catch(() => undefined);
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [status]);

  if (count === 0) return null;
  return (
    <span className="ms-1.5 inline-grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] leading-5 font-bold text-primary-foreground" aria-label={t("unread", { count })}>
      {count > 9 ? "9+" : count}
    </span>
  );
}
