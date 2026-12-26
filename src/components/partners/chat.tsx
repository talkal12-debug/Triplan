"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/wizard/controls";
import type { ConversationView, MessageView } from "@/lib/partners/schema";
import { isError, partnersApi } from "./api";
import { PostDates, postPlace } from "./post-card";
import { ProfileLine, SafetyActions } from "./post-detail";

const POLL_MS = 8000;

/**
 * A conversation between a post's author and a traveller who asked to join. Opens once the
 * request is accepted; checks for new messages every few seconds while the tab is visible.
 */
export function Chat({ id }: { id: string }) {
  const t = useTranslations("partners.chat");
  const tp = useTranslations("partners");
  const locale = useLocale();
  const format = useFormatter();
  const [conv, setConv] = useState<ConversationView | null | "missing">(null);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error" | "limit">("idle");
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const r = await partnersApi.chat(id);
    if (isError(r)) return setConv((c) => (c && c !== "missing" ? c : "missing"));
    setConv(r.conversation);
    setMessages((old) => (old.length === r.messages.length ? old : r.messages));
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  if (conv === null) return <p className="text-sm text-muted-foreground">{tp("loading")}</p>;
  if (conv === "missing") {
    return (
      <p className="rounded-md border border-dashed p-6 text-center text-sm">
        {t("missing")}{" "}
        <Link href="/partners?tab=inbox" className="text-primary underline">
          {t("back")}
        </Link>
      </p>
    );
  }

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setState("sending");
    const r = await partnersApi.send(id, body);
    if (isError(r)) return setState(r.error === "limit" ? "limit" : "error");
    setMessages((m) => [...m, r.message]);
    setDraft("");
    setState("idle");
  };

  return (
    <div className="space-y-4">
      <Link href={`/partners/post/${conv.post.id}`} className="block rounded-md border bg-card p-3 text-sm hover:border-primary/40">
        <span className="font-medium">{tp(`kinds.${conv.post.kind}.short`)}</span> · {postPlace(conv.post, locale)} · <PostDates start={conv.post.startDate} end={conv.post.endDate} />
      </Link>
      <ProfileLine p={conv.other} />

      {conv.status === "pending" && (
        <div className="rounded-md border bg-card p-4 text-sm">
          <p className="text-muted-foreground">{conv.sentByMe ? t("waiting") : t("theyAsk")}</p>
          <p className="mt-2 whitespace-pre-line">{conv.message}</p>
          {!conv.sentByMe && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={async () => (await partnersApi.respond(id, "accept"), load())}>
                {t("accept")}
              </Button>
              <Button size="sm" variant="outline" onClick={async () => (await partnersApi.respond(id, "decline"), load())}>
                {t("decline")}
              </Button>
            </div>
          )}
        </div>
      )}

      {(conv.status === "accepted" || conv.status === "closed") && (
        <section aria-label={t("title")} className="space-y-3">
          <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">{t("tip")}</p>
          <div className="rounded-md bg-muted/50 p-3 text-sm">
            <p className="text-xs text-muted-foreground">{conv.sentByMe ? t("youWrote") : t("theyWrote", { name: conv.other.displayName })}</p>
            <p className="whitespace-pre-line">{conv.message}</p>
          </div>
          <ol className="space-y-2" aria-live="polite">
            {messages.map((m) => (
              <li key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.mine ? "bg-primary text-primary-foreground" : "border bg-card"}`}>
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p className={`mt-1 text-[11px] ${m.mine ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {format.dateTime(new Date(m.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div ref={bottom} />
          {conv.status === "accepted" ? (
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <textarea
                className={`${inputClass} min-h-12 flex-1`}
                value={draft}
                maxLength={2000}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={t("placeholder")}
                aria-label={t("placeholder")}
              />
              <Button type="submit" disabled={!draft.trim() || state === "sending"} aria-label={t("send")}>
                <Send aria-hidden />
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">{t("closed")}</p>
          )}
          {state === "error" && <p className="text-sm text-destructive">{t("error")}</p>}
          {state === "limit" && <p className="text-sm text-destructive">{t("limit")}</p>}
        </section>
      )}

      {(conv.status === "declined" || conv.status === "withdrawn") && <p className="text-sm text-muted-foreground">{tp(`requestStatus.${conv.status}`)}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
        {conv.status === "accepted" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (window.confirm(t("endConfirm"))) await partnersApi.respond(id, "close").then(load);
            }}
          >
            {t("end")}
          </Button>
        )}
        <SafetyActions profileId={conv.other.id} postId={null} onBlocked={load} />
      </div>
    </div>
  );
}
