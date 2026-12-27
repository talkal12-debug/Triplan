import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { sampleDay } from "@/lib/data/sample-day";

describe("home page sample day", () => {
  const at = (d: number) => new Date(Date.UTC(2026, 11, 27 + d, 12));

  it("is a real day of a ready-made plan, with four stops and photos", () => {
    for (let d = 0; d < 20; d++) {
      const s = sampleDay(at(d), "he")!;
      expect(s, `day ${d}`).not.toBeNull();
      expect(s.items).toHaveLength(4);
      expect(s.items.filter((i) => i.image).length).toBeGreaterThanOrEqual(3);
      expect(s.items[0].transit).toBeNull();
      expect(s.items.map((i) => i.time)).toEqual([...s.items.map((i) => i.time)].sort());
    }
  });

  it("changes from one day to the next and repeats only after the whole set", () => {
    const ids = Array.from({ length: 30 }, (_, d) => `${sampleDay(at(d), "he")!.templateId}`);
    for (let d = 1; d < ids.length; d++) expect(ids[d]).not.toBe(ids[d - 1]);
    const distinct = new Set(ids).size;
    expect(distinct).toBeGreaterThanOrEqual(8);
    expect(ids[distinct]).toBe(ids[0]);
  });

  it("is the same all day long (Israeli calendar day)", () => {
    const morning = sampleDay(new Date("2027-01-10T06:00:00+02:00"), "he")!;
    const night = sampleDay(new Date("2027-01-10T23:30:00+02:00"), "he")!;
    expect(night.templateId).toBe(morning.templateId);
  });
});
