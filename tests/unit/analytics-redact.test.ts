import { describe, expect, it } from "vitest";

import { redactUrl } from "@/lib/analytics-redact";

describe("analytics URL redaction", () => {
  it("blanks share, invite, trip and chat tokens", () => {
    expect(redactUrl("https://tripzazu.vercel.app/he/share/abc123XYZ")).toBe("https://tripzazu.vercel.app/he/share/[id]");
    expect(redactUrl("https://tripzazu.vercel.app/he/join/tok_9?x=1")).toBe("https://tripzazu.vercel.app/he/join/[id]?x=1");
    expect(redactUrl("https://tripzazu.vercel.app/en/trip/cl123/print")).toBe("https://tripzazu.vercel.app/en/trip/[id]/print");
    expect(redactUrl("https://tripzazu.vercel.app/he/partners/chat/42")).toBe("https://tripzazu.vercel.app/he/partners/chat/[id]");
  });
  it("leaves public pages alone", () => {
    for (const u of ["https://tripzazu.vercel.app/he", "https://tripzazu.vercel.app/he/know-before/it", "https://tripzazu.vercel.app/he/trips", "https://tripzazu.vercel.app/he/plan/destination?to=FR:paris"]) {
      expect(redactUrl(u)).toBe(u);
    }
  });
});

import { ogPhotoPath, wikimediaSource } from "@/lib/og-photo";

describe("og-photo source check", () => {
  const ok = "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Amalfi_sea_view_Italy.JPG/1280px-Amalfi_sea_view_Italy.JPG";
  it("accepts Wikimedia image paths and round-trips them", () => {
    expect(wikimediaSource(ok)?.href).toBe(ok);
    const u = new URL(ogPhotoPath(ok), "https://tripzazu.vercel.app").searchParams.get("u");
    expect(u).toBe(ok);
  });
  it("refuses anything else", () => {
    for (const bad of [null, "", "not a url", "http://thumb.wikimedia.org/wikipedia/x.jpg", "https://evil.example/wikipedia/x.jpg", "https://upload.wikimedia.org/w/index.php", "https://upload.wikimedia.org/wikipedia/x.jpg?y=1", "https://upload.wikimedia.org/wikipedia/x.svg"]) {
      expect(wikimediaSource(bad)).toBeNull();
    }
  });
});
