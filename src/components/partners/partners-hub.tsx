"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { LogIn, MessageCircle, Plus, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/wizard/controls";
import type { CountryLite } from "@/lib/data/countries-lite";
import { genders, postKinds, type ConversationView, type PostView } from "@/lib/partners/schema";
import { isError, partnersApi, type MyProfile } from "./api";
import { PostCard, PostDates, postPlace } from "./post-card";
import { PartnerProfileForm } from "./profile-form";

type Tab = "matches" | "search" | "mine" | "inbox";
const tabs: Tab[] = ["matches", "search", "mine", "inbox"];

/**
 * The partner board: who travels where and when, matches for my trips, my posts, my conversations.
 * Guests get the explanation and a sign-in button; a first visit asks for the partner profile.
 */
export function PartnersHub({ countries }: { countries: CountryLite[] }) {
  const t = useTranslations("partners");
  const { status } = useSession();
  const params = useSearchParams();
  const [profile, setProfile] = useState<MyProfile | undefined>(undefined);
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "matches");

  const loadProfile = useCallback(async () => {
    const r = await partnersApi.profile();
    setProfile(isError(r) ? null : r.profile);
  }, []);

  useEffect(() => {
    if (status === "authenticated") void loadProfile();
  }, [status, loadProfile]);

  if (status === "loading" || (status === "authenticated" && profile === undefined)) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;

  if (status !== "authenticated") {
    return (
      <div className="space-y-4 rounded-md border bg-card p-6">
        <p>{t("guest.body")}</p>
        <ul className="list-disc space-y-1 ps-5 text-sm text-muted-foreground">
          <li>{t("guest.point1")}</li>
          <li>{t("guest.point2")}</li>
          <li>{t("guest.point3")}</li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href={{ pathname: "/signin", query: { callbackUrl: "/partners" } }}>
            <LogIn aria-hidden />
            {t("guest.signIn")}
          </Link></Button>
          <Button asChild variant="outline"><Link href="/partners/safety">
            <ShieldCheck aria-hidden />
            {t("safetyLink")}
          </Link></Button>
        </div>
      </div>
    );
  }

  if (!profile) return <PartnerProfileForm onSaved={loadProfile} first />;
  if (profile.suspended) return <p className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">{t("suspended")}</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-1 rounded-md border bg-card p-1">
          {tabs.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`min-h-10 rounded-sm px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${tab === k ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {t(`tabs.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm"><Link href="/partners/profile">
            {t("editProfile")}
          </Link></Button>
          <Button asChild size="sm"><Link href="/partners/new">
            <Plus aria-hidden />
            {t("newPost")}
          </Link></Button>
        </div>
      </div>
      <div role="tabpanel">
        {tab === "matches" && <Matches />}
        {tab === "search" && <Search countries={countries} />}
        {tab === "mine" && <Mine />}
        {tab === "inbox" && <Inbox />}
      </div>
    </div>
  );
}

function List({ posts, empty, showStatus }: { posts: PostView[] | null; empty: string; showStatus?: boolean }) {
  const t = useTranslations("partners");
  if (posts === null) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  if (posts.length === 0) return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {posts.map((p) => (
        <li key={p.id}>
          <PostCard post={p} showStatus={showStatus} />
        </li>
      ))}
    </ul>
  );
}

function Matches() {
  const t = useTranslations("partners");
  const [data, setData] = useState<{ posts: PostView[]; trips: number } | null>(null);
  useEffect(() => {
    void partnersApi.matches().then((r) => setData(isError(r) ? { posts: [], trips: 0 } : r));
  }, []);
  if (data && data.trips === 0) {
    return (
      <div className="space-y-3 rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
        <p>{t("matches.noTrips")}</p>
        <Button asChild size="sm"><Link href="/plan">{t("matches.plan")}</Link></Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("matches.hint")}</p>
      <List posts={data?.posts ?? null} empty={t("matches.empty")} />
    </div>
  );
}

function Search({ countries }: { countries: CountryLite[] }) {
  const t = useTranslations("partners");
  const locale = useLocale();
  const [q, setQ] = useState({ country: "", city: "", from: "", to: "", kind: "", gender: "" });
  const [cities, setCities] = useState<{ slug: string; names: Record<string, string> }[]>([]);
  const [posts, setPosts] = useState<PostView[] | null>(null);

  useEffect(() => {
    setCities([]);
    if (!q.country) return;
    void fetch(`/api/cities?country=${q.country}&locale=${locale}`)
      .then((r) => (r.ok ? r.json() : { cities: [] }))
      .then((j: { cities: { slug: string; names: Record<string, string> }[] }) => setCities(j.cities ?? []))
      .catch(() => setCities([]));
  }, [q.country, locale]);

  useEffect(() => {
    setPosts(null);
    const filters = Object.fromEntries(Object.entries(q).filter(([, v]) => v));
    const handle = setTimeout(() => void partnersApi.posts(filters).then((r) => setPosts(isError(r) ? [] : r.posts)), 250);
    return () => clearTimeout(handle);
  }, [q]);

  const field = "space-y-1 text-sm";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-md border bg-card p-4 sm:grid-cols-3">
        <label className={field}>
          <span className="font-medium">{t("filters.country")}</span>
          <select className={inputClass} value={q.country} onChange={(e) => setQ({ ...q, country: e.target.value, city: "" })}>
            <option value="">{t("filters.any")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          <span className="font-medium">{t("filters.city")}</span>
          <select className={inputClass} value={q.city} disabled={!q.country} onChange={(e) => setQ({ ...q, city: e.target.value })}>
            <option value="">{t("filters.anyCity")}</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.names[locale] ?? c.names.en}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          <span className="font-medium">{t("filters.kind")}</span>
          <select className={inputClass} value={q.kind} onChange={(e) => setQ({ ...q, kind: e.target.value })}>
            <option value="">{t("filters.any")}</option>
            {postKinds.map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}.short`)}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          <span className="font-medium">{t("filters.from")}</span>
          <input type="date" className={inputClass} value={q.from} onChange={(e) => setQ({ ...q, from: e.target.value })} />
        </label>
        <label className={field}>
          <span className="font-medium">{t("filters.to")}</span>
          <input type="date" className={inputClass} value={q.to} onChange={(e) => setQ({ ...q, to: e.target.value })} />
        </label>
        <label className={field}>
          <span className="font-medium">{t("filters.gender")}</span>
          <select className={inputClass} value={q.gender} onChange={(e) => setQ({ ...q, gender: e.target.value })}>
            <option value="">{t("filters.any")}</option>
            {genders
              .filter((g) => g !== "undisclosed")
              .map((g) => (
                <option key={g} value={g}>
                  {t(`genders.${g}`)}
                </option>
              ))}
          </select>
        </label>
      </div>
      <List posts={posts} empty={t("search.empty")} />
    </div>
  );
}

function Mine() {
  const t = useTranslations("partners");
  const [posts, setPosts] = useState<PostView[] | null>(null);
  useEffect(() => {
    void partnersApi.mine().then((r) => setPosts(isError(r) ? [] : r.posts));
  }, []);
  return <List posts={posts} empty={t("mine.empty")} showStatus />;
}

export function Inbox() {
  const t = useTranslations("partners");
  const locale = useLocale();
  const [list, setList] = useState<ConversationView[] | null>(null);
  useEffect(() => {
    void partnersApi.inbox().then((r) => setList(isError(r) ? [] : r.conversations));
  }, []);
  if (list === null) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  if (list.length === 0) return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t("inbox.empty")}</p>;
  return (
    <ul className="divide-y rounded-md border bg-card">
      {list.map((c) => (
        <li key={c.id}>
          <Link href={`/partners/chat/${c.id}`} className="flex items-start gap-3 p-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
            <MessageCircle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">
                {c.other.displayName}
                <span className="ms-2 text-xs font-normal text-muted-foreground">{t(c.sentByMe ? "inbox.youAsked" : "inbox.theyAsked")}</span>
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {t(`kinds.${c.post.kind}.short`)} · {postPlace(c.post, locale)} · <PostDates start={c.post.startDate} end={c.post.endDate} />
              </span>
              <span className="block text-xs text-muted-foreground">{t(`requestStatus.${c.status}`)}</span>
            </span>
            {c.unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{c.unread}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
