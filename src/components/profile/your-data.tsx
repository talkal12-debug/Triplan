"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { signOut } from "next-auth/react";
import { Trash2, UserX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/** Every key this site keeps in localStorage starts with one of these. */
const LOCAL_PREFIXES = ["triplan:", "tripzazu:"];

function clearLocalData() {
  for (const key of Object.keys(localStorage)) {
    if (LOCAL_PREFIXES.some((p) => key.startsWith(p))) localStorage.removeItem(key);
  }
}

/** "Your data" on the profile page: wipe this device, and for members delete the account. */
export function YourData({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("profile.data");
  const [state, setState] = useState<"idle" | "working" | "error">("idle");

  function wipeDevice() {
    if (!window.confirm(t("deviceConfirm"))) return;
    clearLocalData();
    location.reload();
  }

  async function deleteAccount() {
    if (!window.confirm(t("accountConfirm"))) return;
    setState("working");
    const res = await fetch("/api/profile", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setState("error");
      return;
    }
    clearLocalData();
    await signOut({ redirectTo: "/" });
  }

  return (
    <section className="mt-12" aria-labelledby="your-data-title">
      <h2 id="your-data-title" className="text-xl font-semibold">
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("intro")}{" "}
        <Link href="/privacy" className="font-medium text-foreground underline underline-offset-2">
          {t("privacyLink")}
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={wipeDevice}>
          <Trash2 aria-hidden />
          {t("device")}
        </Button>
        {signedIn && (
          <Button type="button" variant="destructive" onClick={deleteAccount} disabled={state === "working"}>
            <UserX aria-hidden />
            {state === "working" ? t("working") : t("account")}
          </Button>
        )}
      </div>
      {state === "error" && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {t("error")}
        </p>
      )}
    </section>
  );
}
