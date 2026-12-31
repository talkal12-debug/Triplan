import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { hoursText } from "@/lib/trip/hours-text";
import { cuisineText } from "@/lib/i18n/cuisines";

const he = { closed: "סגור", holidays: "חגים" };
const en = { closed: "closed", holidays: "holidays" };
const plain = (s: string) => s.replace(/[\u2066\u2069]/g, "");

describe("opening hours in the reader's language", () => {
  it("names the days in Hebrew and keeps each time range left to right", () => {
    const out = hoursText("Mo-Sa 08:00-22:00; Su 11:00-20:00", "he", he);
    expect(plain(out)).toBe("ב׳–שבת 08:00–22:00 · א׳ 11:00–20:00");
    expect(out).toContain("\u206608:00–22:00\u2069");
  });

  it("reads long day names, holidays and closed days", () => {
    expect(plain(hoursText("Mon-Sat 12:00-22:00, Sun 12:00-20:00)", "en", en))).toBe("Mon–Sat 12:00–22:00, Sun 12:00–20:00");
    expect(plain(hoursText("PH,Th-Tu 11:00-02:00", "he", he))).toBe("חגים, ה׳–ג׳ 11:00–02:00");
    expect(hoursText("Mo off", "he", he)).toBe("ב׳ סגור");
  });

  it("leaves what it does not understand as written", () => {
    expect(hoursText("sunrise-sunset", "he", he)).toBe("sunrise-sunset");
    expect(hoursText("Jan-Mar Mo 10:00-12:00", "he", he)).toBe("Jan-Mar Mo 10:00-12:00");
  });
});

describe("cuisine in the reader's language", () => {
  it("translates OSM values in Hebrew and English, keeps the rest", () => {
    expect(cuisineText("pizza;italian", "he")).toBe("פיצה, איטלקי");
    expect(cuisineText("regional", "en")).toBe("local cuisine");
    expect(cuisineText("coffee_shop", "ru")).toBe("coffee shop");
    expect(cuisineText("uzbek", "he")).toBe("uzbek");
  });
});

describe("guide venues", () => {
  it("drops a website the guide marks as dead", async () => {
    const { guideVenue } = await import("@/lib/data/guide");
    const base = { name: "X", kind: "bar", lat: 52.2, lng: 21, hours: null, wikidata: null, note: null, price: null, band: null, page: null, section: "drink" } as unknown as Parameters<typeof guideVenue>[0];
    expect(guideVenue({ ...base, website: "http://powisle.blog.pl {{dead link|December 2020}}" }, { lat: 52.2, lng: 21 }, 0).website).toBeNull();
    expect(guideVenue({ ...base, website: "https://spaccanapoli.pl/" }, { lat: 52.2, lng: 21 }, 0).website).toBe("https://spaccanapoli.pl/");
  });
});
