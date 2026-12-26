import { describe, expect, it } from "vitest";
import { ageFrom, fitsWants, isAdult, isCurrent, isOneDay, matchScore, overlapDays, shouldHide } from "@/lib/partners/rules";
import { postInputSchema, profileInputSchema } from "@/lib/partners/schema";

const today = new Date("2027-03-10T12:00:00Z");
const none = { genders: [], ageMin: null, ageMax: null, kidsAges: [] };

describe("partner rules", () => {
  it("lets in only travellers who are surely 18", () => {
    expect(ageFrom(2000, today)).toBe(27);
    expect(isAdult(2008, today)).toBe(true); // 18 or 19 this year: at least 18 by now
    expect(isAdult(2009, today)).toBe(false); // may still be 17
  });

  it("shows a post only to the gender and ages it asks for", () => {
    const woman30 = { gender: "female" as const, birthYear: 1997 };
    expect(fitsWants(woman30, none, today)).toBe(true);
    expect(fitsWants(woman30, { ...none, genders: ["female"] }, today)).toBe(true);
    expect(fitsWants(woman30, { ...none, genders: ["male"] }, today)).toBe(false);
    expect(fitsWants({ gender: "undisclosed", birthYear: 1997 }, { ...none, genders: ["female"] }, today)).toBe(false);
    expect(fitsWants(woman30, { ...none, ageMin: 35 }, today)).toBe(false);
    expect(fitsWants(woman30, { ...none, ageMax: 29 }, today)).toBe(false);
    expect(fitsWants(woman30, { ...none, ageMin: 25, ageMax: 35 }, today)).toBe(true);
  });

  it("matches posts that share days in the same country, the same city first", () => {
    const stops = [
      { countryCode: "TH", citySlug: "bangkok", start: "2027-04-01", end: "2027-04-04" },
      { countryCode: "TH", citySlug: "koh-samui", start: "2027-04-05", end: "2027-04-10" },
    ];
    expect(overlapDays({ start: "2027-04-03", end: "2027-04-06" }, stops[0])).toBe(2);
    const samui = matchScore({ countryCode: "TH", citySlug: "koh-samui", start: "2027-04-08", end: "2027-04-12" }, stops);
    const otherCity = matchScore({ countryCode: "TH", citySlug: "chiang-mai", start: "2027-04-02", end: "2027-04-03" }, stops);
    const wholeCountry = matchScore({ countryCode: "TH", citySlug: null, start: "2027-04-02", end: "2027-04-02" }, stops);
    expect(samui).toBeGreaterThan(otherCity);
    expect(wholeCountry).toBeGreaterThan(otherCity);
    expect(otherCity).toBeGreaterThan(0);
    expect(matchScore({ countryCode: "TH", citySlug: "koh-samui", start: "2027-05-01", end: "2027-05-03" }, stops)).toBe(0);
    expect(matchScore({ countryCode: "GR", citySlug: null, start: "2027-04-01", end: "2027-04-10" }, stops)).toBe(0);
  });

  it("hides after two different people report, not one person twice", () => {
    expect(shouldHide(["a"])).toBe(false);
    expect(shouldHide(["a", "a"])).toBe(false);
    expect(shouldHide(["a", "b"])).toBe(true);
  });

  it("keeps a post until its last day and treats evenings as one day", () => {
    expect(isCurrent("2027-03-10", today)).toBe(true);
    expect(isCurrent("2027-03-09", today)).toBe(false);
    expect(isOneDay("shabbat")).toBe(true);
    expect(isOneDay("leg")).toBe(false);
  });

  it("refuses posts and profiles with contact details or without the rules", () => {
    const post = {
      kind: "leg",
      tripId: null,
      countryCode: "TH",
      citySlug: "bangkok",
      cityNames: { en: "Bangkok" },
      placeId: null,
      placeNames: null,
      costItem: null,
      startDate: "2027-04-01",
      endDate: "2027-04-04",
      text: "Looking for company for street food in the evenings",
      wants: none,
    };
    expect(postInputSchema.safeParse(post).success).toBe(true);
    expect(postInputSchema.safeParse({ ...post, endDate: "2027-03-30" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...post, text: "write me at someone@example.com please, thanks" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...post, text: "call me on +66 81 234 5678 any time you like" }).success).toBe(false);
    const profile = { displayName: "Noa", birthYear: 1995, gender: "female", languages: ["he"], bio: "", acceptRules: true };
    expect(profileInputSchema.safeParse(profile).success).toBe(true);
    expect(profileInputSchema.safeParse({ ...profile, acceptRules: false }).success).toBe(false);
  });
});

describe("contact details in public text", () => {
  it("catches emails, links and phone numbers but not dates or prices", async () => {
    const { hasContact } = await import("@/lib/partners/schema");
    expect(hasContact("mail noa@gmail.com")).toBe(true);
    expect(hasContact("see www.example.org")).toBe(true);
    expect(hasContact("wa.me/972501234567")).toBe(true);
    expect(hasContact("050-123-4567")).toBe(true);
    expect(hasContact("+972 50 123 4567")).toBe(true);
    expect(hasContact("from 2027-04-01 to 2027-04-05, about 1500 baht each")).toBe(false);
    expect(hasContact("2 kids aged 5 and 8")).toBe(false);
  });
});
