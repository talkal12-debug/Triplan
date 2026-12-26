"use client";

import type { AdminCase, ConversationView, MessageView, PostView, PublicProfile } from "@/lib/partners/schema";

/** Thin client for /api/partners. Errors come back as { error } with the API's code. */
export type ApiError = { error: string };
export type MyProfile = (PublicProfile & { birthYear: number; suspended: boolean }) | null;

async function call<T>(path: string, init?: RequestInit): Promise<T | ApiError> {
  try {
    const res = await fetch(`/api/partners/${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
    const json = (await res.json().catch(() => ({ error: "server" }))) as T | ApiError;
    if (!res.ok && !(json as ApiError).error) return { error: "server" };
    return json;
  } catch {
    return { error: "network" };
  }
}

export const isError = (x: unknown): x is ApiError => typeof x === "object" && x !== null && "error" in x;

export const partnersApi = {
  profile: () => call<{ profile: MyProfile; admin: boolean; name: string | null }>("profile"),
  saveProfile: (p: unknown) => call<{ profile: PublicProfile }>("profile", { method: "PUT", body: JSON.stringify(p) }),
  posts: (q: Record<string, string>) => call<{ posts: PostView[] }>(`posts?${new URLSearchParams(q)}`),
  matches: () => call<{ posts: PostView[]; trips: number }>("matches"),
  mine: () => call<{ posts: PostView[] }>("mine"),
  post: (id: string) => call<{ post: PostView }>(`posts/${id}`),
  createPost: (p: unknown) => call<{ post: PostView }>("posts", { method: "POST", body: JSON.stringify(p) }),
  setStatus: (id: string, status: "open" | "closed") => call<{ ok: true }>(`posts/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  deletePost: (id: string) => call<{ ok: true }>(`posts/${id}`, { method: "DELETE" }),
  request: (id: string, message: string) => call<{ id: string }>(`posts/${id}/requests`, { method: "POST", body: JSON.stringify({ message }) }),
  respond: (id: string, action: "accept" | "decline" | "withdraw" | "close") => call<{ status: string }>(`requests/${id}`, { method: "PATCH", body: JSON.stringify({ action }) }),
  inbox: () => call<{ conversations: ConversationView[] }>("inbox"),
  unread: () => call<{ unread: number }>("unread"),
  chat: (id: string) => call<{ conversation: ConversationView; messages: MessageView[] }>(`chat/${id}`),
  send: (id: string, body: string) => call<{ message: MessageView }>(`chat/${id}`, { method: "POST", body: JSON.stringify({ body }) }),
  report: (r: { profileId: string; postId: string | null; reason: string; note: string }) => call<{ ok: true }>("report", { method: "POST", body: JSON.stringify(r) }),
  block: (profileId: string) => call<{ ok: true }>("block", { method: "POST", body: JSON.stringify({ profileId }) }),
  count: (q: Record<string, string>) => call<{ count: number }>(`count?${new URLSearchParams(q)}`),
  admin: () => call<{ cases: AdminCase[] }>("admin"),
  adminResolve: (profileId: string, action: "restore" | "remove") => call<{ ok: true }>("admin", { method: "POST", body: JSON.stringify({ profileId, action }) }),
};

/** A place's name in the UI language, falling back to English. */
export function nameIn(names: Record<string, string> | null | undefined, locale: string): string {
  if (!names) return "";
  return names[locale] ?? names.en ?? Object.values(names)[0] ?? "";
}
