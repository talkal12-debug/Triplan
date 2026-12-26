import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth/session";
import { messageInputSchema, postInputSchema, postKinds, genders, profileInputSchema, reportInputSchema, requestInputSchema } from "@/lib/partners/schema";
import * as P from "@/lib/partners/server";
import { ageFrom } from "@/lib/partners/rules";

export const runtime = "nodejs";

/**
 * Travel partners API (one dispatcher; every route needs a signed-in user except /count).
 *
 * GET    profile | posts?country&city&from&to&kind&gender | matches | mine | posts/:id | inbox | unread | chat/:id | count?country&city&from&to | admin
 * PUT    profile
 * POST   posts | posts/:id/requests | chat/:id | report | block | admin
 * PATCH  posts/:id {status} | requests/:id {action}
 * DELETE posts/:id
 */

type Ctx = { params: Promise<{ path?: string[] }> };

const STATUS: Record<P.PartnerError, number> = { no_profile: 409, suspended: 403, minor: 403, not_found: 404, forbidden: 403, limit: 429, invalid: 400, blocked: 403, exists: 409 };

function fail(e: unknown) {
  if (e instanceof P.PartnerFailure) return NextResponse.json({ error: e.code }, { status: STATUS[e.code] });
  if (e instanceof z.ZodError) return NextResponse.json({ error: "invalid", issues: e.issues }, { status: 400 });
  console.error("[partners]", e);
  return NextResponse.json({ error: "server" }, { status: 500 });
}

const body = async (req: Request) => (await req.json().catch(() => ({}))) as unknown;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const filterSchema = z.object({
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  city: z.string().max(80).optional(),
  from: date,
  to: date,
  kind: z.enum(postKinds).optional(),
  gender: z.enum(genders).optional(),
});

async function whoami() {
  const user = await currentUser();
  return user;
}

export async function GET(req: Request, ctx: Ctx) {
  const path = (await ctx.params).path ?? [];
  const url = new URL(req.url);
  const q = Object.fromEntries(url.searchParams);
  // Public: only a number, so guests can see that a destination has travellers looking.
  if (path[0] === "count") {
    const f = filterSchema.safeParse(q);
    if (!f.success || !f.data.country || !f.data.from || !f.data.to) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const count = await P.countPosts(f.data.country, f.data.city ?? null, f.data.from, f.data.to).catch(() => 0);
    return NextResponse.json({ count });
  }
  const user = await whoami();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    switch (path[0]) {
      case "profile": {
        const p = await P.getProfile(user.id);
        return NextResponse.json({
          profile: p ? { ...P.toPublic(p), birthYear: p.birthYear, suspended: Boolean(p.suspendedAt), age: ageFrom(p.birthYear) } : null,
          admin: P.isAdminEmail(user.email),
          name: user.name,
        });
      }
      case "posts":
        if (path[1]) return NextResponse.json({ post: await P.getPost(user.id, path[1]) });
        return NextResponse.json({ posts: await P.listPosts(user.id, filterSchema.parse(q)) });
      case "matches":
        return NextResponse.json(await P.matchesForMyTrips(user.id));
      case "mine":
        return NextResponse.json({ posts: await P.myPosts(user.id) });
      case "inbox":
        return NextResponse.json({ conversations: await P.inbox(user.id) });
      case "unread":
        return NextResponse.json({ unread: await P.unreadCount(user.id).catch(() => 0) });
      case "chat":
        if (!path[1]) break;
        return NextResponse.json(await P.conversation(user.id, path[1]));
      case "admin":
        if (!P.isAdminEmail(user.email)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
        return NextResponse.json({ cases: await P.adminCases() });
    }
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: Request, ctx: Ctx) {
  const path = (await ctx.params).path ?? [];
  const user = await whoami();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    if (path[0] === "profile") {
      const p = await P.saveProfile(user.id, profileInputSchema.parse(await body(req)));
      return NextResponse.json({ profile: P.toPublic(p) });
    }
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const path = (await ctx.params).path ?? [];
  const user = await whoami();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const data = await body(req);
    switch (path[0]) {
      case "posts":
        if (path[1] && path[2] === "requests") return NextResponse.json(await P.sendRequest(user.id, path[1], requestInputSchema.parse(data).message));
        if (!path[1]) return NextResponse.json({ post: await P.createPost(user.id, postInputSchema.parse(data)) });
        break;
      case "chat":
        if (!path[1]) break;
        return NextResponse.json({ message: await P.postMessage(user.id, path[1], messageInputSchema.parse(data).body) });
      case "report":
        await P.report(user.id, reportInputSchema.parse(data));
        return NextResponse.json({ ok: true });
      case "block":
        await P.block(user.id, z.object({ profileId: z.string().min(1) }).parse(data).profileId);
        return NextResponse.json({ ok: true });
      case "admin": {
        if (!P.isAdminEmail(user.email)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
        const a = z.object({ profileId: z.string().min(1), action: z.enum(["restore", "remove"]) }).parse(data);
        await P.adminResolve(a.profileId, a.action);
        return NextResponse.json({ ok: true });
      }
    }
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const path = (await ctx.params).path ?? [];
  const user = await whoami();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const data = await body(req);
    if (path[0] === "posts" && path[1]) {
      await P.setPostStatus(user.id, path[1], z.object({ status: z.enum(["open", "closed"]) }).parse(data).status);
      return NextResponse.json({ ok: true });
    }
    if (path[0] === "requests" && path[1]) {
      const status = await P.respond(user.id, path[1], z.object({ action: z.enum(["accept", "decline", "withdraw", "close"]) }).parse(data).action);
      return NextResponse.json({ status });
    }
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const path = (await ctx.params).path ?? [];
  const user = await whoami();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    if (path[0] === "posts" && path[1]) {
      await P.deletePost(user.id, path[1]);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}
