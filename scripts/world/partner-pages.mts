/**
 * Which partner landing pages exist for the catalogue's countries and cities
 * (data/partner-pages.json). The partners below have one page per country or city
 * but answer 404 for places they do not serve, so a link is shown only where the
 * page was found here:
 *
 *   airalo          eSIM per country          airalo.com/<country>-esim  (from its sitemap)
 *   localrent       car rental, few countries  localrent.com/en/<country>/<city>/  (or the country page)
 *   kiwitaxi        airport transfers          kiwitaxi.com/en/<country>/<city>
 *   welcomepickups  airport transfers          welcomepickups.com/<city>/airport-transfer/
 *
 *   npx tsx scripts/world/partner-pages.mts          # only places not checked yet
 *   FULL=1 npx tsx scripts/world/partner-pages.mts   # all again
 *   PART=airalo ... / PART=rest ...                   # two runs side by side (see below)
 */
import fs from "node:fs";
import path from "node:path";

type City = { slug: string; countryCode: string; names: { en: string } };
type Country = { code: string; names: { en: string } };
export type PartnerPages = {
  /** country code -> path after the host, e.g. "thailand-esim" */
  airalo: Record<string, string | null>;
  localrentCountry: Record<string, string | null>;
  /** city slug -> path */
  localrent: Record<string, string | null>;
  kiwitaxi: Record<string, string | null>;
  welcomepickups: Record<string, string | null>;
};

const OUT = path.join("data", "partner-pages.json");
const UA = "TripZazu/1.0 (+https://tripzazu.vercel.app)";
const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Country names the partners spell differently from the catalogue. */
const COUNTRY_ALIASES: Record<string, string[]> = {
  CZ: ["czech-republic", "czechia"],
  KR: ["south-korea"],
  US: ["united-states", "usa"],
  GB: ["united-kingdom", "uk"],
  AE: ["united-arab-emirates", "uae"],
  TR: ["turkey", "turkiye"],
  VN: ["vietnam", "viet-nam"],
  LA: ["laos"],
  TZ: ["tanzania"],
  BO: ["bolivia"],
  NL: ["netherlands"],
  MK: ["north-macedonia", "macedonia"],
  BA: ["bosnia-and-herzegovina"],
  CV: ["cape-verde", "cabo-verde"],
  CI: ["ivory-coast", "cote-d-ivoire"],
  MO: ["macao", "macau"],
  PR: ["puerto-rico-us", "puerto-rico"],
  RU: [],
};

const countries: Country[] = JSON.parse(fs.readFileSync(path.join("data", "countries.json"), "utf8"));
const cities: City[] = [];
for (const dir of ["world", "parks"]) {
  for (const f of fs.readdirSync(path.join("data", dir))) {
    if (!f.endsWith(".json")) continue;
    cities.push(...(JSON.parse(fs.readFileSync(path.join("data", dir, f), "utf8")).cities as City[]));
  }
}
const usedCountries = countries.filter((c) => cities.some((x) => x.countryCode === c.code));
const countrySlugs = (c: Country) => [...new Set([...(COUNTRY_ALIASES[c.code] ?? []), slug(c.names.en)])];
const citySlugs = (c: City) => [...new Set([c.slug, slug(c.names.en)])];

const empty: PartnerPages = { airalo: {}, localrentCountry: {}, localrent: {}, kiwitaxi: {}, welcomepickups: {} };
const pages: PartnerPages = fs.existsSync(OUT) && !process.env.FULL ? { ...empty, ...JSON.parse(fs.readFileSync(OUT, "utf8")) } : empty;

/** The path of the page the URL lands on, or null for 404 / a redirect away from it. */
/** Kiwitaxi answers 429 after a few hundred quick requests, so it gets a slower pace. */
const PACE: Record<string, number> = { "kiwitaxi.com": Number(process.env.KIWITAXI_PACE_MS) || 2000 };
/** Hosts whose missing pages come back as 503 instead of 404 (Kiwitaxi does): not a throttle, just "no page". */
const MISSING_IS_503 = new Set(["kiwitaxi.com"]);
async function probe(url: string, keep: (finalPath: string) => boolean): Promise<string | null> {
  let res: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(PACE[new URL(url).host] ?? 1000);
    res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" }, redirect: "follow" });
    if (res.status !== 429 && (res.status < 500 || (res.status === 503 && MISSING_IS_503.has(new URL(url).host)))) break;
    await res.arrayBuffer();
    const wait = Number(res.headers.get("retry-after")) || 60;
    console.log(`HTTP ${res.status} ${url}: waiting ${wait}s`);
    await sleep(wait * 1000);
    res = null;
  }
  if (!res) throw new Error(`still throttled: ${url}`);
  await res.arrayBuffer();
  if (!res.ok) return null;
  const p = new URL(res.url).pathname.replace(/^\//, "");
  return keep(p) ? p : null;
}

async function first(candidates: string[], keep: (p: string) => boolean): Promise<string | null> {
  for (const u of candidates) {
    const p = await probe(u, keep);
    if (p) return p;
  }
  return null;
}

/**
 * Two runs can share the file: PART=airalo checks only Airalo (slow: it limits the pace),
 * PART=rest everything else; each save merges only its own sections into the file on disk.
 */
const PART = process.env.PART ?? "all";
const mine: (keyof PartnerPages)[] =
  PART === "airalo" ? ["airalo"] : PART === "rest" ? ["localrentCountry", "localrent", "kiwitaxi", "welcomepickups"] : ["airalo", "localrentCountry", "localrent", "kiwitaxi", "welcomepickups"];
const save = () => {
  const onDisk: PartnerPages = fs.existsSync(OUT) ? { ...empty, ...JSON.parse(fs.readFileSync(OUT, "utf8")) } : { ...empty };
  for (const k of mine) onDisk[k] = pages[k];
  fs.writeFileSync(OUT, JSON.stringify(onDisk, null, 1) + "\n");
};
const count = (r: Record<string, string | null>) => Object.values(r).filter(Boolean).length;

// Airalo lists every country page in its sitemap: one request instead of one per country (it limits the pace).
const airaloPages = mine.includes("airalo")
  ? new Set(
      [...(await (await fetch("https://www.airalo.com/sitemap-v2-countries.xml", { headers: { "User-Agent": UA } })).text()).matchAll(/<loc>https:\/\/www\.airalo\.com\/([a-z-]+-esim)<\/loc>/g)].map((m) => m[1]),
    )
  : new Set<string>();
for (const c of usedCountries) {
  if (mine.includes("airalo") && (!(c.code in pages.airalo) || process.env.FULL)) {
    pages.airalo[c.code] = countrySlugs(c).map((s) => `${s}-esim`).find((p) => airaloPages.has(p)) ?? null;
    save();
  }
  if (mine.includes("localrentCountry") && !(c.code in pages.localrentCountry)) {
    pages.localrentCountry[c.code] = await first(countrySlugs(c).map((s) => `https://www.localrent.com/en/${s}/`), (p) => p.split("/").filter(Boolean).length === 2);
    save();
  }
}
console.log(`countries: airalo ${count(pages.airalo)}/${usedCountries.length}, localrent ${count(pages.localrentCountry)}`);

if (mine.includes("kiwitaxi")) {
  let n = 0;
  for (const city of cities) {
    const lrCountry = pages.localrentCountry[city.countryCode];
    if (lrCountry && !(city.slug in pages.localrent)) {
      pages.localrent[city.slug] = await first(citySlugs(city).map((s) => `https://www.localrent.com/${lrCountry}${s}/`), (p) => p.split("/").filter(Boolean).length === 3);
    }
    const country = countries.find((c) => c.code === city.countryCode);
    if (country && !(city.slug in pages.kiwitaxi)) {
      const urls = countrySlugs(country).flatMap((cs) => citySlugs(city).map((s) => `https://kiwitaxi.com/en/${cs}/${s}`));
      pages.kiwitaxi[city.slug] = await first(urls.slice(0, 4), (p) => p.split("/").filter(Boolean).length === 3 && !p.includes("search"));
    }
    // Welcome Pickups puts scripts behind a Cloudflare challenge ("Just a moment..."): not probed, not worked around.
    if (process.env.WELCOME_PICKUPS === "1" && !(city.slug in pages.welcomepickups)) {
      pages.welcomepickups[city.slug] = await first(citySlugs(city).map((s) => `https://www.welcomepickups.com/${s}/airport-transfer/`), (p) => p.endsWith("airport-transfer/"));
    }
    if (++n % 20 === 0) {
      save();
      console.log(`${n}/${cities.length}`);
    }
  }
  save();
  console.log(`done: localrent cities ${count(pages.localrent)}, kiwitaxi ${count(pages.kiwitaxi)}, welcomepickups ${count(pages.welcomepickups)}`);
}
