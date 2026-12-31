/**
 * OSM opening hours ("Mo-Th,Su 12:00-22:00; Fr 12:00-23:00") in the reader's language:
 * day abbreviations become the locale's short weekday names, ranges get an en dash.
 * Anything the formatter does not recognise (free text, "sunrise", month rules) is left
 * as written: a half-translated string would read worse than the original. Client-safe, pure.
 */
const DAY_TOKENS: Record<string, number> = {
  mo: 1, mon: 1, monday: 1,
  tu: 2, tue: 2, tues: 2, tuesday: 2,
  we: 3, wed: 3, wednesday: 3,
  th: 4, thu: 4, thur: 4, thurs: 4, thursday: 4,
  fr: 5, fri: 5, friday: 5,
  sa: 6, sat: 6, saturday: 6,
  su: 0, sun: 0, sunday: 0,
};

/** Short weekday names for a locale, Sunday first ("א׳"... in Hebrew, "Mon"... in English). */
function shortWeekdays(locale: string): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2023, 0, 1 + i))).replace(/^יום\s+/, ""));
}

export function hoursText(raw: string, locale: string, words: { closed: string; holidays: string }): string {
  const days = shortWeekdays(locale);
  let unknown = false;
  const out = raw
    .replace(/\)\s*$/, "")
    .replace(/[A-Za-z]+/g, (w) => {
      const key = w.toLowerCase();
      if (key in DAY_TOKENS) return days[DAY_TOKENS[key]];
      if (key === "ph") return words.holidays;
      if (key === "off" || key === "closed") return words.closed;
      unknown = true;
      return w;
    })
    // Each time range in a left-to-right isolate, so a right-to-left page shows "08:00–22:00", not "22:00–08:00".
    .replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, "\u2066$1–$2\u2069")
    .replace(/\s*;\s*/g, " · ")
    .replace(/\s*,\s*/g, ", ");
  if (unknown) return raw;
  // Day ranges ("ב׳-ה׳"): an en dash between two day names.
  const names = days.map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return out.replace(new RegExp(`(${names})\\s*-\\s*(${names})`, "g"), "$1–$2");
}
