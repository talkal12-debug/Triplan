/**
 * Builds data/country-plugs.json: socket types, voltage and frequency for every country,
 * from Wikipedia's "Mains electricity by country" table (CC BY-SA), which cites the IEC
 * World Plugs list for each row. Where a row carries the IEC note ("types C and F, 230 V,
 * 50 Hz") that wins; otherwise the table's own columns are used.
 *
 * Usage: npx tsx scripts/world/country-plugs.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const UA = "TripZazu/1.0 (+https://tripzazu.vercel.app)";
const PAGE = "Mains_electricity_by_country";
const API = `https://en.wikipedia.org/w/api.php?action=parse&page=${PAGE}&prop=wikitext&format=json&formatversion=2`;

/** Table names that differ from data/countries.json's English names. */
const ALIAS: Record<string, string> = {
  "bonaire": "BQ", "congo, republic of the": "CG", "congo, democratic republic of the": "CD", "us virgin islands": "VI",
  "bahamas": "BS", "the bahamas": "BS", "gambia": "GM", "the gambia": "GM", "czech republic": "CZ", "czechia": "CZ",
  "democratic republic of the congo": "CD", "dr congo": "CD", "republic of the congo": "CG", "congo": "CG",
  "ivory coast": "CI", "côte d'ivoire": "CI", "east timor": "TL", "timor-leste": "TL", "eswatini": "SZ", "swaziland": "SZ",
  "federated states of micronesia": "FM", "micronesia": "FM", "north korea": "KP", "south korea": "KR",
  "laos": "LA", "macau": "MO", "macao": "MO", "moldova": "MD", "russia": "RU", "syria": "SY", "taiwan": "TW",
  "tanzania": "TZ", "vatican city": "VA", "vietnam": "VN", "united states": "US", "united kingdom": "GB",
  "palestine": "PS", "state of palestine": "PS", "brunei": "BN", "cape verde": "CV", "iran": "IR", "bolivia": "BO",
  "venezuela": "VE", "north macedonia": "MK", "são tomé and príncipe": "ST", "sao tome and principe": "ST",
  "saint kitts and nevis": "KN", "saint lucia": "LC", "saint vincent and the grenadines": "VC", "curaçao": "CW",
  "sint maarten": "SX", "saint martin": "MF", "saint barthélemy": "BL", "caribbean netherlands": "BQ",
  "united states virgin islands": "VI", "british virgin islands": "VG", "falkland islands": "FK", "pitcairn islands": "PN",
  "hong kong": "HK", "kosovo": "XK", "réunion": "RE", "reunion": "RE", "turkey": "TR", "türkiye": "TR",
  "myanmar": "MM", "burma": "MM", "saint helena, ascension and tristan da cunha": "SH", "saint helena": "SH",
  "wallis and futuna": "WF", "saint pierre and miquelon": "PM", "the netherlands": "NL", "netherlands": "NL",
  "the philippines": "PH", "guinea-bissau": "GW", "cocos (keeling) islands": "CC", "åland": "AX", "åland islands": "AX",
};

const res = await fetch(API, { headers: { "User-Agent": UA } });
if (!res.ok) throw new Error(`wikipedia: ${res.status}`);
const wikitext = ((await res.json()) as { parse: { wikitext: string } }).parse.wikitext;
const table = wikitext.slice(wikitext.indexOf("{|"), wikitext.indexOf("\n|}", wikitext.indexOf("{|")));

const root = process.cwd();
const raw = JSON.parse(readFileSync(join(root, "data/countries.json"), "utf8")) as { countries?: Country[] } | Country[];
type Country = { code: string; names: { en: string } };
const list = Array.isArray(raw) ? raw : raw.countries ?? [];
const byName = new Map(list.map((c) => [c.names.en.toLowerCase(), c.code]));
const codeFor = (name: string) => ALIAS[name.toLowerCase()] ?? byName.get(name.toLowerCase());

const clean = (s: string) =>
  s
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "")
    .replace(/\{\{(?:sfn|efn|refn|citation needed|cn)[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/<br\s*\/?>/g, " ")
    .trim();
const letters = (s: string) => [...new Set(s.match(/\b[A-O]\b/g) ?? [])].sort();
/** Household voltages: the first figure of each "230/400 V" (the second is three-phase). */
const volts = (s: string) => [...new Set([...s.matchAll(/(\d{3})(?:\s*\/\s*\d{3})?\s*V\b/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
const iecVolts = (s: string) => [...new Set([...s.matchAll(/(\d{3})(?=[^A-Za-z]*V\b)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
const household = (s: string) => volts(s).filter((v) => v >= 100 && v <= 250).slice(0, 1);
const hertz = (s: string) => [...new Set((s.match(/\b(50|60)\b/g) ?? []).map(Number))].sort((a, b) => a - b);

type Plugs = { types: string[]; voltage: number[]; frequency: number[] };
const out: Record<string, Plugs> = {};
const unmatched: string[] = [];
for (const row of table.split(/\n\|-/).slice(1)) {
  const cells = row.split(/\n\|/).map((c) => c.trim()).filter((c, i) => i > 0 || c);
  const head = cells[0] ?? "";
  const flag = /\{\{flag(?:country|icon)?\|([^|}]+)/i.exec(head);
  if (!flag) continue;
  const name = flag[1].trim();
  const code = codeFor(name);
  if (!code) {
    unmatched.push(name);
    continue;
  }
  // The IEC note, e.g. "types C and F, 230 V, 50 Hz", is the fallback for empty columns.
  const iec = /loc=[^(]*\(([^)]*)\)/.exec(head)?.[1] ?? "";
  const [, typeCol = "", , voltCol = "", hzCol = ""] = cells.map(clean);
  const iecTypes = /types?\s+([A-O](?:[,\s]+(?:and\s+)?[A-O]\b)*)/.exec(iec)?.[1] ?? "";
  const entry: Plugs = {
    types: letters(typeCol).length ? letters(typeCol) : letters(iecTypes),
    // IEC gives the household voltage; the table also lists three-phase and commercial supplies.
    voltage: iecVolts(iec).length ? iecVolts(iec) : household(voltCol).length ? household(voltCol) : household(clean((cells[3] ?? "").slice(0, 40))),
    frequency: hertz(hzCol).length ? hertz(hzCol) : hertz(iec.replace(/\d{3}\s*V/g, "")),
  };
  if (!out[code] && entry.types.length) out[code] = entry;
}

const missing = list.filter((c) => !out[c.code]).map((c) => `${c.code} ${c.names.en}`);
writeFileSync(
  join(root, "data/country-plugs.json"),
  JSON.stringify({ source: `https://en.wikipedia.org/wiki/${PAGE}`, license: "CC BY-SA 4.0", generatedAt: new Date().toISOString().slice(0, 10), plugs: out }, null, 1) + "\n",
);
console.log(`${Object.keys(out).length} countries with plugs`);
if (unmatched.length) console.log("unmatched rows:", unmatched.join(" | "));
if (missing.length) console.log("no data:", missing.join(" | "));
