import { wikimediaSource } from "@/lib/og-photo";

const UA = "TripZazu/1.0 (+https://tripzazu.vercel.app)";

/** A Wikimedia photo served from our domain for link previews (see lib/og-photo.ts). Cached a month at the edge. */
export async function GET(request: Request) {
  const source = wikimediaSource(new URL(request.url).searchParams.get("u"));
  if (!source) return new Response("Not a Wikimedia image", { status: 400 });
  const res = await fetch(source, { headers: { "User-Agent": UA } });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) return new Response(null, { status: 502 });
  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400",
    },
  });
}
