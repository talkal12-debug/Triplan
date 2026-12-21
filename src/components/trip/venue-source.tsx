"use client";

import { useTranslations } from "next-intl";
import type { Venue } from "@/lib/nearby/schema";

/** Where a list of venues comes from: Wikivoyage picks (CC BY-SA, linked) and/or OpenStreetMap. */
export function VenueSource({ venues }: { venues: Venue[] }) {
  const t = useTranslations("plan.nearby");
  if (venues.length === 0) return null;
  const page = venues.find((v) => v.source === "wikivoyage" && v.page)?.page;
  const osm = venues.some((v) => v.source !== "wikivoyage");
  return (
    <p className="text-[11px] text-muted-foreground">
      {page && (
        <>
          {t("guideNote")}{" "}
          <a href={`https://en.wikivoyage.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" onClick={(e) => e.stopPropagation()}>
            {t("guideLink")}
          </a>
          {osm && " "}
        </>
      )}
      {osm && t("osmNote")}
    </p>
  );
}
