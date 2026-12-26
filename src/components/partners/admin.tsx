"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AdminCase } from "@/lib/partners/schema";
import { isError, partnersApi } from "./api";

/** Reports waiting for review. Only the addresses in ADMIN_EMAILS get anything back from the API. */
export function PartnersAdmin() {
  const t = useTranslations("partners.admin");
  const tp = useTranslations("partners");
  const [cases, setCases] = useState<AdminCase[] | null | "forbidden">(null);

  const load = useCallback(async () => {
    const r = await partnersApi.admin();
    setCases(isError(r) ? "forbidden" : r.cases);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (cases === null) return <p className="text-sm text-muted-foreground">{tp("loading")}</p>;
  if (cases === "forbidden") return <p className="rounded-md border p-4 text-sm">{t("forbidden")}</p>;
  if (cases.length === 0) return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>;

  return (
    <ul className="space-y-4">
      {cases.map((c) => (
        <li key={c.profile.id} className="space-y-3 rounded-md border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">
              {c.profile.displayName}, {c.profile.age}
            </p>
            {c.profile.suspended && <Badge variant="destructive">{t("suspended")}</Badge>}
            <span className="text-xs text-muted-foreground">{t("since", { date: c.profile.memberSince })}</span>
          </div>
          {c.profile.bio && <p className="text-sm whitespace-pre-line">{c.profile.bio}</p>}
          <div>
            <h3 className="text-sm font-medium">{t("reports", { count: c.reports.length })}</h3>
            <ul className="mt-1 space-y-1 text-sm">
              {c.reports.map((r) => (
                <li key={r.id} className="rounded bg-muted p-2">
                  <span className="font-medium">{tp(`safety.reasons.${r.reason}`)}</span> · {r.reporter} · {r.createdAt.slice(0, 10)}
                  {r.note && <p className="whitespace-pre-line text-muted-foreground">{r.note}</p>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium">{t("posts")}</h3>
            <ul className="mt-1 space-y-1 text-sm">
              {c.posts.map((p) => (
                <li key={p.id} className="rounded border p-2">
                  <span className="text-xs text-muted-foreground">
                    {tp(`kinds.${p.kind}.short`)} · {p.city} · {p.startDate} · {tp(`status.${p.status}`)}
                  </span>
                  <p className="whitespace-pre-line">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={async () => (await partnersApi.adminResolve(c.profile.id, "restore"), load())}>
              {t("restore")}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                if (window.confirm(t("removeConfirm"))) await partnersApi.adminResolve(c.profile.id, "remove").then(load);
              }}
            >
              {t("remove")}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
