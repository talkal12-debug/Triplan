import file from "../../../data/country-timezones.json";

const zones = (file as { zones: Record<string, string[]> }).zones;

/** IANA time zones of a country (tz database zone.tab). */
export function countryTimezones(code: string): string[] {
  return zones[code.toUpperCase()] ?? [];
}

/** Offset from UTC in minutes of `timeZone` at `date`. */
export function offsetMinutes(timeZone: string, date: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name ?? "");
  if (!m) return 0; // "GMT" alone
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** "UTC+1", "UTC+5:30", "UTC−3", "UTC". */
export function formatOffset(min: number): string {
  if (min === 0) return "UTC";
  const a = Math.abs(min);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `UTC${min < 0 ? "−" : "+"}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

export type ZoneOffsets = { std: number; dst: number | null };

/**
 * The distinct standard / summer-time offsets of a country in `year`, sorted by standard
 * offset. Summer time is whichever of mid-January and mid-July is ahead (so the southern
 * hemisphere comes out right too).
 */
export function countryOffsets(code: string, year = new Date().getUTCFullYear()): ZoneOffsets[] {
  const jan = new Date(Date.UTC(year, 0, 15, 12));
  const jul = new Date(Date.UTC(year, 6, 15, 12));
  const seen = new Map<string, ZoneOffsets>();
  for (const tz of countryTimezones(code)) {
    const a = offsetMinutes(tz, jan);
    const b = offsetMinutes(tz, jul);
    const o = { std: Math.min(a, b), dst: a === b ? null : Math.max(a, b) };
    seen.set(`${o.std}/${o.dst}`, o);
  }
  return [...seen.values()].sort((x, y) => x.std - y.std || (x.dst ?? x.std) - (y.dst ?? y.std));
}
