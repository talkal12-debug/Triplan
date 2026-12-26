import "server-only";
import type { PartnerPost, PartnerProfile, PartnerRequest } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { listUserTrips } from "@/lib/trips/server";
import { ageFrom, fitsWants, isAdult, isCurrent, matchScore, shouldHide, type TripStop } from "./rules";
import {
  HIDE_AFTER_REPORTS,
  wantsSchema,
  type AdminCase,
  type ConversationView,
  type Gender,
  type MessageView,
  type PostInput,
  type PostKind,
  type PostView,
  type ProfileInput,
  type PublicProfile,
  type RequestStatus,
} from "./schema";

/**
 * Travel partners, server side. Every read checks the viewer: signed in, adult profile, not
 * suspended, not blocked by (or blocking) the author, and someone the post asked for.
 */

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://tripzazu.vercel.app";
const MAX_OPEN_POSTS = 10;
const MAX_MESSAGES_PER_10_MIN = 30;

export type PartnerError = "no_profile" | "suspended" | "minor" | "not_found" | "forbidden" | "limit" | "invalid" | "blocked" | "exists";
export class PartnerFailure extends Error {
  constructor(public code: PartnerError) {
    super(code);
  }
}

const parse = <T>(json: string | null | undefined, fallback: T): T => {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
};
const day = (d: Date) => d.toISOString().slice(0, 10);

export function toPublic(p: PartnerProfile): PublicProfile {
  return {
    id: p.id,
    displayName: p.displayName,
    age: ageFrom(p.birthYear),
    gender: p.gender as Gender,
    languages: parse<string[]>(p.languages, []),
    bio: p.bio,
    memberSince: day(p.createdAt),
  };
}

// --- profile ---------------------------------------------------------------------------

export async function getProfile(userId: string): Promise<PartnerProfile | null> {
  return prisma.partnerProfile.findUnique({ where: { userId } });
}

/** The viewer's profile, or why they cannot use the board yet. */
export async function activeProfile(userId: string): Promise<PartnerProfile> {
  const p = await getProfile(userId);
  if (!p) throw new PartnerFailure("no_profile");
  if (p.suspendedAt) throw new PartnerFailure("suspended");
  if (!isAdult(p.birthYear)) throw new PartnerFailure("minor");
  return p;
}

export async function saveProfile(userId: string, input: ProfileInput): Promise<PartnerProfile> {
  if (!isAdult(input.birthYear)) throw new PartnerFailure("minor");
  const data = { displayName: input.displayName, birthYear: input.birthYear, gender: input.gender, languages: JSON.stringify(input.languages), bio: input.bio };
  return prisma.partnerProfile.upsert({
    where: { userId },
    create: { userId, ...data, rulesAcceptedAt: new Date() },
    update: data,
  });
}

// --- visibility --------------------------------------------------------------------------

/** Users the viewer blocked or who blocked the viewer: neither side sees the other. */
async function blockedWith(userId: string): Promise<Set<string>> {
  const rows = await prisma.partnerBlock.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
  return new Set(rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId)));
}

type PostRow = PartnerPost & { user: { partnerProfile: PartnerProfile | null } };

function visibleTo(post: PostRow, viewer: PartnerProfile, blocked: Set<string>): boolean {
  if (post.userId === viewer.userId) return true;
  const author = post.user.partnerProfile;
  if (!author || author.suspendedAt) return false;
  if (post.status !== "open" || !isCurrent(day(post.endDate))) return false;
  if (blocked.has(post.userId)) return false;
  return fitsWants({ gender: viewer.gender as Gender, birthYear: viewer.birthYear }, wantsSchema.parse(parse(post.wants, {})));
}

function toView(post: PostRow, viewerId: string, myRequest: { id: string; status: string } | null, pending?: number): PostView {
  return {
    id: post.id,
    kind: post.kind as PostKind,
    countryCode: post.countryCode,
    citySlug: post.citySlug,
    cityNames: parse(post.cityNames, { en: post.citySlug ?? post.countryCode }),
    placeId: post.placeId,
    placeNames: parse(post.placeNames, null),
    costItem: (post.costItem as PostView["costItem"]) ?? null,
    startDate: day(post.startDate),
    endDate: day(post.endDate),
    text: post.text,
    wants: wantsSchema.parse(parse(post.wants, {})),
    status: post.status as PostView["status"],
    createdAt: post.createdAt.toISOString(),
    author: toPublic(post.user.partnerProfile!),
    mine: post.userId === viewerId,
    myRequest: myRequest ? { id: myRequest.id, status: myRequest.status as RequestStatus } : null,
    ...(pending !== undefined ? { pending } : {}),
  };
}

const withAuthor = { user: { select: { partnerProfile: true } } } as const;

async function myRequestsOn(userId: string, postIds: string[]) {
  const rows = await prisma.partnerRequest.findMany({ where: { fromUserId: userId, postId: { in: postIds } }, select: { id: true, postId: true, status: true } });
  return new Map(rows.map((r) => [r.postId, r]));
}

// --- posts -----------------------------------------------------------------------------------

export type BoardFilter = { country?: string; city?: string; from?: string; to?: string; kind?: PostKind; gender?: Gender };

export async function listPosts(userId: string, f: BoardFilter): Promise<PostView[]> {
  const viewer = await activeProfile(userId);
  const today = day(new Date());
  const rows = (await prisma.partnerPost.findMany({
    where: {
      status: "open",
      endDate: { gte: new Date(`${f.from && f.from > today ? f.from : today}T00:00:00Z`) },
      ...(f.to ? { startDate: { lte: new Date(`${f.to}T00:00:00Z`) } } : {}),
      ...(f.country ? { countryCode: f.country } : {}),
      ...(f.city ? { OR: [{ citySlug: f.city }, { citySlug: null }] } : {}),
      ...(f.kind ? { kind: f.kind } : {}),
    },
    include: withAuthor,
    orderBy: { startDate: "asc" },
    take: 200,
  })) as PostRow[];
  const blocked = await blockedWith(userId);
  const visible = rows.filter((p) => visibleTo(p, viewer, blocked) && (!f.gender || p.user.partnerProfile?.gender === f.gender));
  const mine = await myRequestsOn(userId, visible.map((p) => p.id));
  return visible.slice(0, 100).map((p) => toView(p, userId, mine.get(p.id) ?? null));
}

/** The viewer's trips as country/city/date stops (from the plan when built, else the whole trip per city). */
async function tripStops(userId: string): Promise<TripStop[]> {
  const trips = await listUserTrips(userId).catch(() => []);
  const stops: TripStop[] = [];
  for (const t of trips) {
    const days = t.plan?.itinerary?.days ?? [];
    if (days.length > 0) {
      for (const d of days) {
        const country = t.plan!.itinerary.stays.find((x) => x.id === d.stayId)?.countryCode ?? t.preferences.destinations[0]?.countryCode;
        if (!country) continue;
        const last = stops[stops.length - 1];
        if (last && last.citySlug === d.citySlug && last.countryCode === country) last.end = d.date;
        else stops.push({ countryCode: country, citySlug: d.citySlug, start: d.date, end: d.date });
      }
    } else {
      const start = t.preferences.dates.start;
      const end = new Date(Date.parse(`${start}T00:00:00Z`) + (t.preferences.dates.days - 1) * 86_400_000).toISOString().slice(0, 10);
      for (const dest of t.preferences.destinations) for (const c of dest.cities) stops.push({ countryCode: dest.countryCode, citySlug: c, start, end });
    }
  }
  return stops.filter((s) => isCurrent(s.end));
}

/** Posts that fit the viewer's own trips (same country, shared days), best first. */
export async function matchesForMyTrips(userId: string): Promise<{ posts: PostView[]; trips: number }> {
  const stops = await tripStops(userId);
  if (stops.length === 0) return { posts: [], trips: 0 };
  const countries = [...new Set(stops.map((s) => s.countryCode))];
  const viewer = await activeProfile(userId);
  const rows = (await prisma.partnerPost.findMany({
    where: { status: "open", countryCode: { in: countries }, endDate: { gte: new Date(`${day(new Date())}T00:00:00Z`) }, userId: { not: userId } },
    include: withAuthor,
    take: 300,
  })) as PostRow[];
  const blocked = await blockedWith(userId);
  const scored = rows
    .filter((p) => visibleTo(p, viewer, blocked))
    .map((p) => ({ p, score: matchScore({ countryCode: p.countryCode, citySlug: p.citySlug, start: day(p.startDate), end: day(p.endDate) }, stops) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.startDate.getTime() - b.p.startDate.getTime());
  const mine = await myRequestsOn(userId, scored.map((x) => x.p.id));
  return { posts: scored.slice(0, 60).map((x) => toView(x.p, userId, mine.get(x.p.id) ?? null)), trips: new Set(stops.map((s) => s.countryCode)).size };
}

export async function myPosts(userId: string): Promise<PostView[]> {
  await activeProfile(userId);
  const rows = (await prisma.partnerPost.findMany({ where: { userId, status: { not: "removed" } }, include: { ...withAuthor, requests: { select: { status: true } } }, orderBy: { startDate: "asc" } })) as (PostRow & { requests: { status: string }[] })[];
  return rows.map((p) => toView(p, userId, null, p.requests.filter((r) => r.status === "pending").length));
}

export async function createPost(userId: string, input: PostInput): Promise<PostView> {
  await activeProfile(userId);
  if (!isCurrent(input.endDate)) throw new PartnerFailure("invalid");
  const open = await prisma.partnerPost.count({ where: { userId, status: "open", endDate: { gte: new Date() } } });
  if (open >= MAX_OPEN_POSTS) throw new PartnerFailure("limit");
  const post = await prisma.partnerPost.create({
    data: {
      userId,
      kind: input.kind,
      tripId: input.tripId,
      countryCode: input.countryCode,
      citySlug: input.citySlug,
      cityNames: JSON.stringify(input.cityNames),
      placeId: input.placeId,
      placeNames: input.placeNames ? JSON.stringify(input.placeNames) : null,
      costItem: input.costItem,
      startDate: new Date(`${input.startDate}T00:00:00Z`),
      endDate: new Date(`${input.endDate}T00:00:00Z`),
      text: input.text,
      wants: JSON.stringify(input.wants),
    },
    include: withAuthor,
  });
  return toView(post as PostRow, userId, null, 0);
}

export async function getPost(userId: string, postId: string): Promise<PostView> {
  const viewer = await activeProfile(userId);
  const post = (await prisma.partnerPost.findUnique({ where: { id: postId }, include: { ...withAuthor, requests: { select: { status: true } } } })) as (PostRow & { requests: { status: string }[] }) | null;
  if (!post || !visibleTo(post, viewer, await blockedWith(userId))) throw new PartnerFailure("not_found");
  const mine = await myRequestsOn(userId, [post.id]);
  return toView(post, userId, mine.get(post.id) ?? null, post.userId === userId ? post.requests.filter((r) => r.status === "pending").length : undefined);
}

/** Author only: close (no new requests) or reopen; delete removes it with its conversations. */
export async function setPostStatus(userId: string, postId: string, status: "open" | "closed"): Promise<void> {
  const post = await prisma.partnerPost.findUnique({ where: { id: postId } });
  if (!post || post.userId !== userId) throw new PartnerFailure("not_found");
  if (post.status === "hidden" || post.status === "removed") throw new PartnerFailure("forbidden");
  await prisma.partnerPost.update({ where: { id: postId }, data: { status } });
}

export async function deletePost(userId: string, postId: string): Promise<void> {
  const res = await prisma.partnerPost.deleteMany({ where: { id: postId, userId } });
  if (res.count === 0) throw new PartnerFailure("not_found");
}

/** How many open posts a destination has, for guests and for the trip view's "find a partner" hint. */
export async function countPosts(country: string, city: string | null, from: string, to: string): Promise<number> {
  return prisma.partnerPost.count({
    where: {
      status: "open",
      countryCode: country,
      ...(city ? { OR: [{ citySlug: city }, { citySlug: null }] } : {}),
      startDate: { lte: new Date(`${to}T00:00:00Z`) },
      endDate: { gte: new Date(`${from > day(new Date()) ? from : day(new Date())}T00:00:00Z`) },
      user: { partnerProfile: { suspendedAt: null } },
    },
  });
}

// --- requests and conversations ---------------------------------------------------------------

export async function sendRequest(userId: string, postId: string, message: string): Promise<{ id: string }> {
  const viewer = await activeProfile(userId);
  const post = (await prisma.partnerPost.findUnique({ where: { id: postId }, include: withAuthor })) as PostRow | null;
  if (!post || post.userId === userId || !visibleTo(post, viewer, await blockedWith(userId))) throw new PartnerFailure("not_found");
  const existing = await prisma.partnerRequest.findUnique({ where: { postId_fromUserId: { postId, fromUserId: userId } } });
  if (existing && existing.status !== "withdrawn") throw new PartnerFailure("exists");
  const req = existing
    ? await prisma.partnerRequest.update({ where: { id: existing.id }, data: { status: "pending", message } })
    : await prisma.partnerRequest.create({ data: { postId, fromUserId: userId, message } });
  await notify(post.userId, "request", { name: viewer.displayName, link: `${SITE}/he/partners/inbox` });
  return { id: req.id };
}

type RequestRow = PartnerRequest & { post: PostRow; fromUser: { partnerProfile: PartnerProfile | null } };

async function loadRequest(userId: string, requestId: string): Promise<{ req: RequestRow; isAuthor: boolean }> {
  const req = (await prisma.partnerRequest.findUnique({
    where: { id: requestId },
    include: { post: { include: withAuthor }, fromUser: { select: { partnerProfile: true } } },
  })) as RequestRow | null;
  if (!req) throw new PartnerFailure("not_found");
  const isAuthor = req.post.userId === userId;
  if (!isAuthor && req.fromUserId !== userId) throw new PartnerFailure("not_found");
  return { req, isAuthor };
}

/** accept / decline: the post's author; withdraw: the one who asked; close: either side ends the conversation. */
export async function respond(userId: string, requestId: string, action: "accept" | "decline" | "withdraw" | "close"): Promise<RequestStatus> {
  const me = await activeProfile(userId);
  const { req, isAuthor } = await loadRequest(userId, requestId);
  const allowed =
    (action === "accept" && isAuthor && req.status === "pending") ||
    (action === "decline" && isAuthor && req.status === "pending") ||
    (action === "withdraw" && !isAuthor && req.status === "pending") ||
    (action === "close" && req.status === "accepted");
  if (!allowed) throw new PartnerFailure("forbidden");
  const status: RequestStatus = action === "accept" ? "accepted" : action === "decline" ? "declined" : action === "withdraw" ? "withdrawn" : "closed";
  await prisma.partnerRequest.update({ where: { id: requestId }, data: { status, ...(isAuthor ? { authorReadAt: new Date() } : {}) } });
  if (action === "accept") await notify(req.fromUserId, "accepted", { name: me.displayName, link: `${SITE}/he/partners/chat/${requestId}` });
  return status;
}

export async function inbox(userId: string): Promise<ConversationView[]> {
  await activeProfile(userId);
  const rows = (await prisma.partnerRequest.findMany({
    where: { OR: [{ fromUserId: userId }, { post: { userId } }], status: { in: ["pending", "accepted", "closed"] } },
    include: { post: { include: withAuthor }, fromUser: { select: { partnerProfile: true } }, messages: { orderBy: { createdAt: "desc" }, take: 50, select: { senderId: true, createdAt: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })) as (RequestRow & { messages: { senderId: string; createdAt: Date }[] })[];
  const blocked = await blockedWith(userId);
  return rows
    .filter((r) => {
      const other = r.post.userId === userId ? r.fromUserId : r.post.userId;
      return !blocked.has(other) && r.fromUser.partnerProfile && r.post.user.partnerProfile;
    })
    .map((r) => {
      const sentByMe = r.fromUserId === userId;
      const other = sentByMe ? r.post.user.partnerProfile! : r.fromUser.partnerProfile!;
      const readAt = sentByMe ? r.requesterReadAt : r.authorReadAt;
      const fromOthers = r.messages.filter((m) => m.senderId !== userId);
      const unread = fromOthers.filter((m) => !readAt || m.createdAt > readAt).length + (!sentByMe && r.status === "pending" && !r.authorReadAt ? 1 : 0);
      const lastAt = r.messages[0]?.createdAt ?? r.updatedAt;
      return {
        id: r.id,
        status: r.status as RequestStatus,
        post: {
          id: r.post.id,
          kind: r.post.kind as PostKind,
          countryCode: r.post.countryCode,
          cityNames: parse(r.post.cityNames, { en: r.post.countryCode }),
          placeNames: parse(r.post.placeNames, null),
          startDate: day(r.post.startDate),
          endDate: day(r.post.endDate),
        },
        other: toPublic(other),
        sentByMe,
        message: r.message,
        lastAt: lastAt.toISOString(),
        unread,
      };
    });
}

/** Pending requests on my posts plus unread messages: the badge on the nav. */
export async function unreadCount(userId: string): Promise<number> {
  const p = await getProfile(userId);
  if (!p || p.suspendedAt) return 0;
  const list = await inbox(userId);
  return list.reduce((n, c) => n + c.unread, 0);
}

export async function conversation(userId: string, requestId: string): Promise<{ conversation: ConversationView; messages: MessageView[] }> {
  await activeProfile(userId);
  const { req, isAuthor } = await loadRequest(userId, requestId);
  const other = isAuthor ? req.fromUserId : req.post.userId;
  if ((await blockedWith(userId)).has(other)) throw new PartnerFailure("not_found");
  const list = await inbox(userId);
  const view = list.find((c) => c.id === requestId);
  if (!view) throw new PartnerFailure("not_found");
  const messages =
    req.status === "accepted" || req.status === "closed"
      ? await prisma.partnerMessage.findMany({ where: { requestId }, orderBy: { createdAt: "asc" }, take: 500 })
      : [];
  await prisma.partnerRequest.update({ where: { id: requestId }, data: isAuthor ? { authorReadAt: new Date() } : { requesterReadAt: new Date() } });
  return { conversation: { ...view, unread: 0 }, messages: messages.map((m) => ({ id: m.id, mine: m.senderId === userId, body: m.body, createdAt: m.createdAt.toISOString() })) };
}

export async function postMessage(userId: string, requestId: string, body: string): Promise<MessageView> {
  const me = await activeProfile(userId);
  const { req, isAuthor } = await loadRequest(userId, requestId);
  if (req.status !== "accepted") throw new PartnerFailure("forbidden");
  const other = isAuthor ? req.fromUserId : req.post.userId;
  if ((await blockedWith(userId)).has(other)) throw new PartnerFailure("blocked");
  const recent = await prisma.partnerMessage.count({ where: { senderId: userId, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= MAX_MESSAGES_PER_10_MIN) throw new PartnerFailure("limit");
  const previous = await prisma.partnerMessage.findFirst({ where: { requestId, senderId: userId }, orderBy: { createdAt: "desc" } });
  const msg = await prisma.partnerMessage.create({ data: { requestId, senderId: userId, body } });
  await prisma.partnerRequest.update({ where: { id: requestId }, data: isAuthor ? { authorReadAt: new Date() } : { requesterReadAt: new Date() } });
  // One mail per burst: only when this side has been quiet for half an hour.
  if (!previous || Date.now() - previous.createdAt.getTime() > 30 * 60_000) {
    await notify(other, "message", { name: me.displayName, link: `${SITE}/he/partners/chat/${requestId}` });
  }
  return { id: msg.id, mine: true, body: msg.body, createdAt: msg.createdAt.toISOString() };
}

// --- safety --------------------------------------------------------------------------------------

/** The traveller behind a public profile id (profiles are what other people see). */
async function userOfProfile(profileId: string): Promise<string> {
  const p = await prisma.partnerProfile.findUnique({ where: { id: profileId }, select: { userId: true } });
  if (!p) throw new PartnerFailure("not_found");
  return p.userId;
}

export async function report(userId: string, input: { profileId: string; postId: string | null; reason: string; note: string }): Promise<void> {
  await activeProfile(userId);
  const target = await userOfProfile(input.profileId);
  if (target === userId) throw new PartnerFailure("invalid");
  if (input.postId) {
    const post = await prisma.partnerPost.findUnique({ where: { id: input.postId } });
    if (!post || post.userId !== target) throw new PartnerFailure("not_found");
  }
  const existing = await prisma.partnerReport.findFirst({ where: { reporterId: userId, userId: target, postId: input.postId } });
  if (!existing) await prisma.partnerReport.create({ data: { reporterId: userId, userId: target, postId: input.postId, reason: input.reason, note: input.note } });
  const open = await prisma.partnerReport.findMany({ where: { userId: target, resolvedAt: null }, select: { reporterId: true, postId: true } });
  let hid = false;
  if (input.postId && shouldHide(open.filter((r) => r.postId === input.postId).map((r) => r.reporterId))) {
    await prisma.partnerPost.updateMany({ where: { id: input.postId, status: "open" }, data: { status: "hidden" } });
    hid = true;
  }
  // The person themself goes on hold (every post hidden until the admin looks) when two people
  // reported them from a conversation, or three different people reported anything of theirs.
  const aboutPerson = open.filter((r) => r.postId === null).map((r) => r.reporterId);
  if (shouldHide(aboutPerson) || new Set(open.map((r) => r.reporterId)).size >= HIDE_AFTER_REPORTS + 1) {
    await prisma.partnerProfile.updateMany({ where: { userId: target, suspendedAt: null }, data: { suspendedAt: new Date() } });
    hid = true;
  }
  await notifyAdmins(hid ? "hidden" : "report", `${SITE}/he/partners/admin`);
}

export async function block(userId: string, profileId: string): Promise<void> {
  await activeProfile(userId);
  const target = await userOfProfile(profileId);
  if (target === userId) throw new PartnerFailure("invalid");
  await prisma.partnerBlock.upsert({ where: { blockerId_blockedId: { blockerId: userId, blockedId: target } }, create: { blockerId: userId, blockedId: target }, update: {} });
  // Conversations between the two end.
  await prisma.partnerRequest.updateMany({
    where: { status: { in: ["pending", "accepted"] }, OR: [{ fromUserId: userId, post: { userId: target } }, { fromUserId: target, post: { userId } }] },
    data: { status: "closed" },
  });
}

// --- moderation ------------------------------------------------------------------------------------

export function isAdminEmail(email: string | null): boolean {
  if (!email) return false;
  const list = (getEnv().ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}


export async function adminCases(): Promise<AdminCase[]> {
  const reports = await prisma.partnerReport.findMany({
    where: { resolvedAt: null },
    include: { reporter: { select: { partnerProfile: { select: { displayName: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const byUser = new Map<string, typeof reports>();
  for (const r of reports) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  const out: AdminCase[] = [];
  for (const [uid, list] of byUser) {
    const profile = await prisma.partnerProfile.findUnique({ where: { userId: uid } });
    if (!profile) continue;
    const posts = await prisma.partnerPost.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 20 });
    out.push({
      profile: { ...toPublic(profile), suspended: Boolean(profile.suspendedAt) },
      reports: list.map((r) => ({ id: r.id, reason: r.reason, note: r.note, createdAt: r.createdAt.toISOString(), postId: r.postId, reporter: r.reporter.partnerProfile?.displayName ?? "?" })),
      posts: posts.map((p) => ({ id: p.id, kind: p.kind, status: p.status, text: p.text, city: parse<Record<string, string>>(p.cityNames, {}).he ?? parse<Record<string, string>>(p.cityNames, {}).en ?? p.countryCode, startDate: day(p.startDate) })),
    });
  }
  return out;
}

/**
 * restore: the reports were wrong; posts and the traveller come back. remove: the traveller's
 * hidden posts are taken down and the suspension stays. Either way the reports are closed.
 */
export async function adminResolve(profileId: string, action: "restore" | "remove"): Promise<void> {
  const uid = await userOfProfile(profileId);
  if (action === "restore") {
    await prisma.partnerProfile.update({ where: { userId: uid }, data: { suspendedAt: null } });
    await prisma.partnerPost.updateMany({ where: { userId: uid, status: "hidden" }, data: { status: "open" } });
  } else {
    await prisma.partnerProfile.update({ where: { userId: uid }, data: { suspendedAt: new Date() } });
    await prisma.partnerPost.updateMany({ where: { userId: uid, status: { in: ["open", "hidden", "closed"] } }, data: { status: "removed" } });
    await prisma.partnerRequest.updateMany({ where: { OR: [{ fromUserId: uid }, { post: { userId: uid } }], status: { in: ["pending", "accepted"] } }, data: { status: "closed" } });
  }
  await prisma.partnerReport.updateMany({ where: { userId: uid, resolvedAt: null }, data: { resolvedAt: new Date() } });
}

// --- mail ------------------------------------------------------------------------------------------

const MAIL_TEXT = {
  request: { subject: "TripZazu: בקשה חדשה למודעה שלך", body: (n: string) => `${n} רוצה להצטרף. אפשר לאשר או לדחות בתיבת השותפים:` },
  accepted: { subject: "TripZazu: הבקשה שלך אושרה", body: (n: string) => `${n} אישר/ה את הבקשה. אפשר להתחיל לדבר:` },
  message: { subject: "TripZazu: הודעה חדשה", body: (n: string) => `${n} כתב/ה לך:` },
} as const;

/** Email when a key exists; otherwise the badge in the site is the only signal. Never throws. */
async function notify(userId: string, kind: keyof typeof MAIL_TEXT, p: { name: string; link: string }): Promise<void> {
  const key = getEnv().AUTH_RESEND_KEY;
  if (!key) return;
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user?.email) return;
    const t = MAIL_TEXT[kind];
    await sendMail(key, user.email, t.subject, `${t.body(p.name)}\n${p.link}\n\nכדי להפסיק לקבל מיילים כאלה, אפשר לסגור את המודעה או את השיחה.`);
  } catch (e) {
    console.warn("[partners] mail failed", e instanceof Error ? e.message : e);
  }
}

async function notifyAdmins(kind: "report" | "hidden", link: string): Promise<void> {
  const env = getEnv();
  if (!env.AUTH_RESEND_KEY || !env.ADMIN_EMAILS) return;
  const subject = kind === "hidden" ? "TripZazu: מודעה הוסתרה אחרי דיווחים" : "TripZazu: דיווח חדש בלוח השותפים";
  for (const to of env.ADMIN_EMAILS.split(",").map((s) => s.trim()).filter(Boolean)) {
    await sendMail(env.AUTH_RESEND_KEY, to, subject, `יש דיווח שמחכה לבדיקה:\n${link}`).catch((e) => console.warn("[partners] admin mail failed", e instanceof Error ? e.message : e));
  }
}

async function sendMail(apiKey: string, to: string, subject: string, text: string): Promise<void> {
  const from = getEnv().AUTH_EMAIL_FROM ?? "TripZazu <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) throw new Error(`resend: ${res.status}`);
}
