/**
 * Where to eat and drink, from Wikivoyage: every city article has hand-picked "Eat" listings
 * (by price: budget, mid-range, splurge) and "Drink" listings (bars, clubs, cafés), each with a
 * one-line description written by travellers. OpenStreetMap only knows that a restaurant exists;
 * Wikivoyage says which ones are worth the trip (Carnivore in Nairobi is 5 km out of town).
 *
 * City -> English Wikipedia article (city.image.page) -> Wikidata -> English Wikivoyage article.
 * Big cities keep their listings in district articles ("Rome/Trastevere"): those are read too.
 * Only listings with coordinates are kept (the planner needs distances). Text is CC BY-SA 4.0:
 * the UI names Wikivoyage and links the article.
 *
 * Usage: npx tsx scripts/world/eat.mts [cc ...]   (no args = every country)
 * Output: data/eat/{cc}.json
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { poisFileSchema, type CitySeed } from "../../src/lib/data/schemas.ts";
import { guideFileSchema, type GuideVenue, type GuideFile } from "../../src/lib/data/guide-schema.ts";
import { parseArticle } from "../../src/lib/data/wikivoyage.ts";

const UA = "TripZazu-build/1.0 (https://tripzazu.vercel.app)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_DISTRICTS = 14;
const OUT = join(process.cwd(), "data", "eat");

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- MediaWiki API answers, read field by field
async function getJson(url: string, tries = 4): Promise<any> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(2000 * (i + 1));
    }
  }
}

/** enwiki titles -> enwikivoyage titles, 50 at a time. */
async function voyageTitles(enwiki: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < enwiki.length; i += 50) {
    const chunk = enwiki.slice(i, i + 50);
    const p = new URLSearchParams({ action: "wbgetentities", sites: "enwiki", titles: chunk.join("|"), props: "sitelinks", sitefilter: "enwiki|enwikivoyage", format: "json", normalize: "1" });
    const j = await getJson(`https://www.wikidata.org/w/api.php?${p}`);
    for (const e of Object.values<{ sitelinks?: Record<string, { title: string }> }>(j.entities ?? {})) {
      const from = e.sitelinks?.enwiki?.title;
      const to = e.sitelinks?.enwikivoyage?.title;
      if (from && to) out.set(from, to);
    }
    await sleep(500);
  }
  return out;
}

async function wikitext(title: string): Promise<{ title: string; text: string } | null> {
  const p = new URLSearchParams({ action: "parse", page: title, prop: "wikitext", format: "json", formatversion: "2", redirects: "1" });
  const j = await getJson(`https://en.wikivoyage.org/w/api.php?${p}`);
  if (!j.parse) return null;
  return { title: j.parse.title, text: j.parse.wikitext };
}

async function districts(title: string): Promise<string[]> {
  const p = new URLSearchParams({ action: "query", list: "allpages", apprefix: `${title}/`, apnamespace: "0", aplimit: "50", apfilterredir: "nonredirects", format: "json", formatversion: "2" });
  const j = await getJson(`https://en.wikivoyage.org/w/api.php?${p}`);
  return (j.query?.allpages ?? []).map((x: { title: string }) => x.title).slice(0, MAX_DISTRICTS);
}

async function cityVenues(title: string): Promise<{ page: string; venues: GuideVenue[] }> {
  const main = await wikitext(title);
  if (!main) return { page: title, venues: [] };
  let venues = parseArticle(main.text, main.title);
  // Huge cities list nothing on the main page ("see the district articles").
  if (venues.length < 25) {
    for (const d of await districts(main.title)) {
      await sleep(400);
      const art = await wikitext(d).catch(() => null);
      if (art) venues = venues.concat(parseArticle(art.text, art.title));
    }
  }
  // Same place listed twice (main page and a district): keep the first.
  const seen = new Set<string>();
  venues = venues.filter((v) => {
    const k = `${v.name.toLowerCase()}|${v.lat.toFixed(3)}|${v.lng.toFixed(3)}`;
    return !seen.has(k) && seen.add(k);
  });
  return { page: main.title, venues };
}

function catalogue(): Map<string, CitySeed[]> {
  const by = new Map<string, CitySeed[]>();
  for (const dir of ["world", "pois"]) {
    for (const f of readdirSync(join(process.cwd(), "data", dir))) {
      if (!f.endsWith(".json")) continue;
      const file = poisFileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "data", dir, f), "utf8")));
      for (const c of file.cities) {
        const cc = c.countryCode.toLowerCase();
        const list = by.get(cc) ?? [];
        if (!list.some((x) => x.slug === c.slug)) list.push(c);
        by.set(cc, list);
      }
    }
  }
  return by;
}

const enTitle = (c: CitySeed) => {
  const page = c.image?.page;
  if (page && page.startsWith("https://en.wikipedia.org/wiki/")) return decodeURIComponent(page.slice("https://en.wikipedia.org/wiki/".length)).replace(/_/g, " ");
  return c.names.en;
};

async function main() {
  mkdirSync(OUT, { recursive: true });
  const by = catalogue();
  const only = process.argv.slice(2).map((s) => s.toLowerCase());
  const countries = [...by.keys()].filter((cc) => only.length === 0 || only.includes(cc)).sort();
  const titles = await voyageTitles([...new Set(countries.flatMap((cc) => by.get(cc)!.map(enTitle)))]);
  let total = 0;
  for (const cc of countries) {
    const file: GuideFile = { generatedAt: new Date().toISOString(), source: "Wikivoyage (CC BY-SA 4.0), https://en.wikivoyage.org", cities: {} };
    for (const city of by.get(cc)!) {
      const title = titles.get(enTitle(city)) ?? city.names.en;
      try {
        const { page, venues } = await cityVenues(title);
        // Listings far outside the city (a district article that wandered) are dropped.
        const [s, w, n, e] = city.bbox;
        const pad = 0.25;
        const near = venues.filter((v) => v.lat >= s - pad && v.lat <= n + pad && v.lng >= w - pad && v.lng <= e + pad);
        if (near.length) file.cities[city.slug] = { page, venues: near };
        total += near.length;
        console.log(`${cc} ${city.slug}: ${page} eat ${near.filter((v) => v.section === "eat").length} drink ${near.filter((v) => v.section === "drink").length}`);
      } catch (err) {
        console.log(`${cc} ${city.slug}: FAILED ${(err as Error).message}`);
      }
      await sleep(600);
    }
    guideFileSchema.parse(file);
    writeFileSync(join(OUT, `${cc}.json`), `${JSON.stringify(file, null, 1)}\n`);
  }
  console.log(`done: ${total} listings`);
}

if (process.argv[1]?.endsWith("eat.mts") && !existsSync(join(OUT, ".lock"))) await main();
