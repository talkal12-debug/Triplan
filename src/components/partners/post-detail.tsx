"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Ban, CalendarDays, Check, Flag, MapPin, MessageCircle, Send, Trash2, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { inputClass } from "@/components/wizard/controls";
import { hasContact, reportReasons, type ConversationView, type PostView, type PublicProfile } from "@/lib/partners/schema";
import { isError, partnersApi } from "./api";
import { PostDates, postPlace } from "./post-card";

export function ProfileLine({ p }: { p: PublicProfile }) {
  const t = useTranslations("partners");
  return (
    <div className="space-y-1 rounded-md border bg-card p-4 text-sm">
      <p className="font-semibold">
        {p.displayName}, {p.age}
        {p.gender !== "undisclosed" && <span className="ms-2 font-normal text-muted-foreground">{t(`genders.${p.gender}`)}</span>}
      </p>
      <p className="text-muted-foreground">{p.languages.map((l) => t(`langs.${l}`)).join(" · ")}</p>
      {p.bio && <p className="whitespace-pre-line">{p.bio}</p>}
    </div>
  );
}

/** Report (with a reason) and block: on every post and conversation of someone else. */
export function SafetyActions({ profileId, postId, onBlocked }: { profileId: string; postId: string | null; onBlocked?: () => void }) {
  const t = useTranslations("partners.safety");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("inappropriate");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<"" | "reported" | "blocked">("");

  if (done) return <p role="status" className="text-sm text-muted-foreground">{t(done)}</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <Flag aria-hidden />
          {t("report")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={async () => {
            if (!window.confirm(t("blockConfirm"))) return;
            const r = await partnersApi.block(profileId);
            if (!isError(r)) {
              setDone("blocked");
              onBlocked?.();
            }
          }}
        >
          <Ban aria-hidden />
          {t("block")}
        </Button>
      </div>
      {open && (
        <form
          className="space-y-2 rounded-md border bg-card p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await partnersApi.report({ profileId, postId, reason, note: note.trim() });
            if (!isError(r)) setDone("reported");
          }}
        >
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("reason")}</span>
            <select className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)}>
              {reportReasons.map((r) => (
                <option key={r} value={r}>
                  {t(`reasons.${r}`)}
                </option>
              ))}
            </select>
          </label>
          <textarea className={`${inputClass} min-h-16`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} aria-label={t("note")} />
          <p className="text-xs text-muted-foreground">{t("reportHint")}</p>
          <Button type="submit" size="sm" variant="destructive">
            {t("send")}
          </Button>
        </form>
      )}
    </div>
  );
}

export function PostDetail({ id }: { id: string }) {
  const t = useTranslations("partners");
  const td = useTranslations("partners.detail");
  const locale = useLocale();
  const router = useRouter();
  const [post, setPost] = useState<PostView | null | "missing">(null);
  const [requests, setRequests] = useState<ConversationView[]>([]);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");

  const load = useCallback(async () => {
    const r = await partnersApi.post(id);
    if (isError(r)) return setPost("missing");
    setPost(r.post);
    if (r.post.mine) {
      const inbox = await partnersApi.inbox();
      if (!isError(inbox)) setRequests(inbox.conversations.filter((c) => c.post.id === id && !c.sentByMe));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (post === null) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  if (post === "missing") {
    return (
      <div className="space-y-3 rounded-md border border-dashed p-6 text-center text-sm">
        <p>{td("missing")}</p>
        <Link href="/partners" className="text-primary underline">
          {td("back")}
        </Link>
      </div>
    );
  }

  const act = async (rid: string, action: "accept" | "decline") => {
    await partnersApi.respond(rid, action);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{t(`kinds.${post.kind}.short`)}</Badge>
          {post.costItem && <Badge variant="outline">{t(`costItems.${post.costItem}`)}</Badge>}
          {post.status !== "open" && <Badge variant="outline">{t(`status.${post.status}`)}</Badge>}
        </div>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <MapPin className="size-5 text-muted-foreground" aria-hidden />
          {postPlace(post, locale)}
        </h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          <PostDates start={post.startDate} end={post.endDate} />
        </p>
        <p className="whitespace-pre-line">{post.text}</p>
        {post.wants.kidsAges.length > 0 && <p className="text-sm text-muted-foreground">{td("kids", { ages: post.wants.kidsAges.join(", ") })}</p>}
        {(post.wants.genders.length > 0 || post.wants.ageMin || post.wants.ageMax) && (
          <p className="text-sm text-muted-foreground">
            {td("lookingFor")}{" "}
            {[post.wants.genders.map((g) => t(`genders.${g}`)).join(" / "), post.wants.ageMin || post.wants.ageMax ? `${post.wants.ageMin ?? 18}–${post.wants.ageMax ?? 99}` : ""].filter(Boolean).join(", ")}
          </p>
        )}
      </div>

      {!post.mine && (
        <>
          <section className="space-y-2" aria-label={td("about")}>
            <h2 className="text-sm font-semibold">{td("about")}</h2>
            <ProfileLine p={post.author} />
          </section>
          {post.myRequest?.status === "accepted" ? (
            <Button asChild>
              <Link href={`/partners/chat/${post.myRequest.id}`}>
                <MessageCircle aria-hidden />
                {td("openChat")}
              </Link>
            </Button>
          ) : post.myRequest && post.myRequest.status !== "withdrawn" ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-4 text-sm">
              <span>{t(`requestStatus.${post.myRequest.status}`)}</span>
              {post.myRequest.status === "pending" && (
                <Button type="button" variant="outline" size="sm" onClick={async () => (await partnersApi.respond(post.myRequest!.id, "withdraw"), load())}>
                  {td("withdraw")}
                </Button>
              )}
            </div>
          ) : post.status === "open" ? (
            <form
              className="space-y-2 rounded-md border bg-card p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setState("sending");
                const r = await partnersApi.request(post.id, message.trim());
                setState(isError(r) ? "error" : "idle");
                if (!isError(r)) await load();
              }}
            >
              <label className="block space-y-1 text-sm">
                <span className="font-medium">{td("requestLabel")}</span>
                <textarea className={`${inputClass} min-h-20`} value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder={td("requestPlaceholder")} />
              </label>
              <p className={`text-xs ${hasContact(message) ? "text-destructive" : "text-muted-foreground"}`}>{hasContact(message) ? t("contact") : td("requestHint")}</p>
              <Button type="submit" disabled={message.trim().length < 2 || hasContact(message) || state === "sending"}>
                <Send aria-hidden />
                {td("sendRequest")}
              </Button>
              {state === "error" && <p className="text-sm text-destructive">{td("error")}</p>}
            </form>
          ) : null}
          <SafetyActions profileId={post.author.id} postId={post.id} onBlocked={() => router.push("/partners")} />
        </>
      )}

      {post.mine && (
        <>
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">{td("requests")}</h2>
            {requests.length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{td("noRequests")}</p>
            ) : (
              <ul className="space-y-3">
                {requests.map((r) => (
                  <li key={r.id} className="space-y-2 rounded-md border bg-card p-4">
                    <ProfileLine p={r.other} />
                    <p className="text-sm whitespace-pre-line">{r.message}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.status === "pending" ? (
                        <>
                          <Button type="button" size="sm" onClick={() => act(r.id, "accept")}>
                            <Check aria-hidden />
                            {td("accept")}
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => act(r.id, "decline")}>
                            <X aria-hidden />
                            {td("decline")}
                          </Button>
                        </>
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/partners/chat/${r.id}`}>
                            <MessageCircle aria-hidden />
                            {td("openChat")}
                          </Link>
                        </Button>
                      )}
                      <SafetyActions profileId={r.other.id} postId={null} onBlocked={load} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="flex flex-wrap gap-2">
            {(post.status === "open" || post.status === "closed") && (
              <Button type="button" variant="outline" onClick={async () => (await partnersApi.setStatus(post.id, post.status === "open" ? "closed" : "open"), load())}>
                {post.status === "open" ? td("close") : td("reopen")}
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (!window.confirm(td("deleteConfirm"))) return;
                await partnersApi.deletePost(post.id);
                router.push("/partners?tab=mine");
              }}
            >
              <Trash2 aria-hidden />
              {td("delete")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
