/**
 * Builds data/country-timezones.json: the IANA time zones of every country, from the tz
 * database's zone.tab (public domain). Offsets and summer time are worked out at runtime
 * with Intl, so they follow the rules of the year being shown.
 *
 * Usage: npx tsx scripts/world/country-timezones.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const UA = "TripZazu/1.0 (+https://tripzazu.vercel.app)";
const SOURCE = "https://raw.githubusercontent.com/eggert/tz/main/zone.tab";
/** Territories zone.tab leaves out. */
const EXTRA: Record<string, string[]> = {
  XK: ["Europe/Belgrade"], // Kosovo keeps Central European Time
  BV: ["Etc/UTC"], // Bouvet Island, uninhabited
  HM: ["Indian/Kerguelen"], // Heard and McDonald, UTC+5
};

const res = await fetch(SOURCE, { headers: { "User-Agent": UA } });
if (!res.ok) throw new Error(`zone.tab: ${res.status}`);
const zones: Record<string, string[]> = {};
for (const line of (await res.text()).split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const [cc, , tz] = line.split("\t");
  (zones[cc] ??= []).push(tz);
}
for (const [cc, tz] of Object.entries(EXTRA)) zones[cc] ??= tz;

const root = process.cwd();
const countries = JSON.parse(readFileSync(join(root, "data/countries.json"), "utf8")) as { countries?: { code: string }[] } | { code: string }[];
const list = Array.isArray(countries) ? countries : countries.countries ?? [];
const missing = list.filter((c) => !zones[c.code]).map((c) => c.code);
if (missing.length) throw new Error(`no time zone for ${missing.join(" ")}`);
for (const tz of Object.values(zones).flat()) new Intl.DateTimeFormat("en", { timeZone: tz }); // throws on an unknown zone

const out = Object.fromEntries(list.map((c) => [c.code, zones[c.code]]));
writeFileSync(join(root, "data/country-timezones.json"), JSON.stringify({ source: SOURCE, generatedAt: new Date().toISOString().slice(0, 10), zones: out }, null, 1) + "\n");
console.log(`${list.length} countries, ${Object.values(out).flat().length} zones`);
