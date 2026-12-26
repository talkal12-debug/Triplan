/**
 * Agoda city ids for every catalogue city (data/agoda-cities.json, slug -> id).
 *
 * Agoda's search page takes dates and party only with a numeric city id
 * (search?city=17198&checkIn=...&los=4); its text search drops to the home page and
 * its city pages (city/koh-samui-th.html) ignore the dates. Each city page carries
 * its id as "objectId", so it is read once here and shipped with the data.
 * Cities whose page is missing keep the city-page link (no dates) as before.
 *
 *   npx tsx scripts/world/agoda-ids.mts          # only cities not in the file yet
 *   FULL=1 npx tsx scripts/world/agoda-ids.mts   # all again
 */
import fs from "node:fs";
import path from "node:path";

type City = { slug: string; countryCode: string; names: { en: string } };

const OUT = path.join("data", "agoda-cities.json");
const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const cities: City[] = [];
for (const dir of ["world", "parks"]) {
  for (const f of fs.readdirSync(path.join("data", dir))) {
    if (!f.endsWith(".json")) continue;
    cities.push(...(JSON.parse(fs.readFileSync(path.join("data", dir, f), "utf8")).cities as City[]));
  }
}

const known: Record<string, number> = fs.existsSync(OUT) && !process.env.FULL ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const todo = cities.filter((c) => !(c.slug in known));
console.log(`${cities.length} cities, ${todo.length} to look up`);

async function lookup(c: City): Promise<number | null> {
  // The catalogue slug first ("london"), as the app's links use it; English names can be "Greater London".
  for (const name of [...new Set([c.slug, slug(c.names.en)])]) {
    const id = await lookupPage(`https://www.agoda.com/city/${name}-${c.countryCode.toLowerCase()}.html`);
    if (id) return id;
  }
  return null;
}

async function lookupPage(url: string): Promise<number | null> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36", "Accept-Language": "en" }, redirect: "follow" });
  if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
  if (!res.ok) return null;
  // A city that Agoda does not know redirects to the home page, which has no city objectId.
  if (!/\/city\//.test(res.url)) return null;
  const m = (await res.text()).match(/"objectId":(\d+)/);
  return m ? Number(m[1]) : null;
}

let found = 0;
let failedInARow = 0;
const missing: string[] = [];
for (const c of todo) {
  let id: number | null = null;
  try {
    id = await lookup(c);
  } catch {
    id = null;
  }
  if (id) {
    known[c.slug] = id;
    found++;
    failedInARow = 0;
  } else {
    missing.push(`${c.countryCode} ${c.slug}`);
    // Agoda answers 502 to everything once it throttles: stop and keep what was found, rerun later.
    if (++failedInARow >= 6) {
      console.log("six misses in a row: throttled, stopping");
      break;
    }
  }
  await new Promise((r) => setTimeout(r, 2500));
}
const sorted = Object.fromEntries(Object.entries(known).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(OUT, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`found ${found}, missing ${missing.length}${missing.length ? `: ${missing.join(", ")}` : ""}`);
