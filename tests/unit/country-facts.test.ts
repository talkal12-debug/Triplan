import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { countries } from "@/lib/data/countries";
import { countryOffsets, countryTimezones, formatOffset } from "@/lib/data/timezones";
import { countryPlugs, israeliPlugFit, lowVoltage } from "@/lib/data/plugs";

describe("country time zones (IANA)", () => {
  it("every country has at least one zone", () => {
    const missing = countries.filter((c) => countryTimezones(c.code).length === 0).map((c) => c.code);
    expect(missing).toEqual([]);
  });

  it("knows summer time and odd offsets", () => {
    expect(countryOffsets("IT", 2027)).toEqual([{ std: 60, dst: 120 }]);
    expect(countryOffsets("GB", 2027)).toEqual([{ std: 0, dst: 60 }]);
    expect(countryOffsets("IL", 2027)).toEqual([{ std: 120, dst: 180 }]);
    expect(countryOffsets("IN", 2027)).toEqual([{ std: 330, dst: null }]);
    expect(countryOffsets("JO", 2027)).toEqual([{ std: 180, dst: null }]);
    expect(new Set(countryOffsets("RU", 2027).map((o) => o.std)).size).toBe(11);
    expect(formatOffset(345)).toBe("UTC+5:45");
    expect(formatOffset(-180)).toBe("UTC−3");
    expect(formatOffset(0)).toBe("UTC");
  });
});

describe("country plugs", () => {
  it("covers the countries people travel to", () => {
    const missing = countries.filter((c) => !countryPlugs(c.code)).map((c) => c.code);
    // Only uninhabited or tiny territories are left without a row in the source table.
    expect(missing.length).toBeLessThan(25);
    for (const code of ["IL", "IT", "GB", "US", "JP", "TH", "IN", "PL", "KE", "AU", "BR"]) expect(countryPlugs(code), code).not.toBeNull();
  });

  it("says when an Israeli charger fits", () => {
    expect(israeliPlugFit(countryPlugs("IT")!.types)).toBe("all");
    expect(israeliPlugFit(countryPlugs("GB")!.types)).not.toBe("all");
    expect(israeliPlugFit(countryPlugs("US")!.types)).toBe("adapter");
    expect(israeliPlugFit(countryPlugs("TH")!.types)).toBe("some");
    expect(lowVoltage(countryPlugs("JP")!.voltage)).toBe(true);
    expect(lowVoltage(countryPlugs("DE")!.voltage)).toBe(false);
  });
});
