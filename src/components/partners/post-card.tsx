"use client";

import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { useCalendarFormat } from "@/lib/i18n/use-calendar-format";
import type { PostView } from "@/lib/partners/schema";
import { nameIn } from "./api";

/** Dates of a post: one day for an evening or Shabbat, else a range. */
export function PostDates({ start, end }: { start: string; end: string }) {
  const fmt = useCalendarFormat();
  const opts = { day: "numeric", month: "short" } as const;
  return <>{start === end ? fmt(start, { weekday: "short", ...opts }) : `${fmt(start, opts)} – ${fmt(end, opts)}`}</>;
}

/** Where the post is: the activity, else the city, else the country. */
export function postPlace(post: Pick<PostView, "placeNames" | "cityNames">, locale: string): string {
  const place = nameIn(post.placeNames, locale);
  const city = nameIn(post.cityNames, locale);
  return place ? `${place} · ${city}` : city;
}

export function PostCard({ post, showStatus = false }: { post: PostView; showStatus?: boolean }) {
  const t = useTranslations("partners");
  const locale = useLocale();
  return (
    <Link href={`/partners/post/${post.id}`} className="block rounded-md border bg-card p-4 transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{t(`kinds.${post.kind}.short`)}</Badge>
        {post.costItem && <Badge variant="outline">{t(`costItems.${post.costItem}`)}</Badge>}
        {showStatus && post.status !== "open" && <Badge variant="outline">{t(`status.${post.status}`)}</Badge>}
        {post.mine && post.pending ? <Badge>{t("pendingCount", { count: post.pending })}</Badge> : null}
        {post.myRequest && <Badge variant="outline">{t(`requestStatus.${post.myRequest.status}`)}</Badge>}
      </div>
      <p className="mt-2 flex items-center gap-1.5 font-semibold">
        <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        {postPlace(post, locale)}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays className="size-4 shrink-0" aria-hidden />
        <PostDates start={post.startDate} end={post.endDate} />
      </p>
      <p className="mt-2 line-clamp-2 text-sm">{post.text}</p>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Users className="size-3.5 shrink-0" aria-hidden />
        {post.mine ? t("byYou") : t("byline", { name: post.author.displayName, age: post.author.age })}
      </p>
    </Link>
  );
}
