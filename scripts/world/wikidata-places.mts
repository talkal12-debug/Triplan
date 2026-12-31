/**
 * Finds world places whose OSM wikidata tag points at a topic rather than at the place itself
 * (a Quaker meeting house in Warsaw tagged with "Quakers", Q170208): the Wikidata item is far
 * from the place, or it has no coordinates and is not a kind of place at all (a person, a religion,
 * an aircraft type, a disambiguation page). Such a place took that item's fame,
 * labels and Wikipedia summary, so the planner ranked a small meeting house first in the city.
 * The fix gives it back what it would have had without Wikidata: iconicity 0.3, no borrowed
 * names, no summary, no wikidata id.
 *
 *   npx tsx scripts/world/wikidata-places.mts          # report only
 *   npx tsx scripts/world/wikidata-places.mts --write  # fix data/world/*.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = "data/world";
const UA = "TripZazu/1.0 (+https://tripzazu.vercel.app)";
const FAR_KM = 50;
/** "Instance of" classes that are places or things one can visit; an item with none of them and no coordinates is a topic. */
const PLACE_CLASS = /museum|church|chapel|cathedral|basilica|temple|shrine|mosque|synagogue|monastery|abbey|park|garden|square|plaza|monument|memorial|statue|sculpture|stele|market|building|structure|bridge|gallery|fort|castle|palace|bastion|redoubt|zoo|aquarium|beach|dune|necropolis|cemetery|tomb|grave|mausoleum|embassy|heritage|cultural property|institution|house|kominka|tower|station|railway|theat|librar|stadium|street|avenue|island|lake|river|mountain|hill|waterfall|cave|viewpoint|neighbo|district|quarter|archaeolog|ruin|gate|wall|fountain|lighthouse|port|harbo|pier|botanic|amusement|attraction|exhibit|venue|hall|center|centre|school|universit|college|hospital|hotel|restaurant|caf|shop|mall|landmark|site|place|ship|vessel|boat|locomotive|legislature|parliament/i;
const write = process.argv.includes("--write");

type Place = {
  id: string;
  city: string;
  nameLocal: string;
  names: Record<string, string>;
  lat: number;
  lng: number;
  iconicity: number;
  wikidata?: string | null;
  summary?: unknown;
};
type File = { places: Place[] } & Record<string, unknown>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

async function sparql(query: string): Promise<{ [k: string]: { value: string } }[]> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch("https://query.wikidata.org/sparql", {
      method: "POST",
      headers: { "User-Agent": UA, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query }),
    });
    if (res.ok) return ((await res.json()) as { results: { bindings: { [k: string]: { value: string } }[] } }).results.bindings;
    if (attempt >= 3) throw new Error(`wikidata sparql HTTP ${res.status}`);
    await sleep(10_000 * (attempt + 1));
  }
}

/** English labels of each item's "instance of" classes; items without any are absent. */
async function classes(ids: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    const rows = await sparql(
      `SELECT ?item ?clsLabel WHERE { VALUES ?item { ${batch.map((q) => `wd:${q}`).join(" ")} } ?item wdt:P31 ?cls . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`,
    );
    for (const r of rows) {
      const q = r.item.value.split("/").pop()!;
      out.set(q, [...(out.get(q) ?? []), r.clsLabel?.value ?? ""]);
    }
    await sleep(1_500);
  }
  return out;
}

/** Coordinates of each item (all of them, an item can have several); items without any are absent. */
async function coordinates(ids: string[]): Promise<Map<string, { lat: number; lng: number }[]>> {
  const out = new Map<string, { lat: number; lng: number }[]>();
  for (let i = 0; i < ids.length; i += 250) {
    const batch = ids.slice(i, i + 250);
    const query = `SELECT ?item ?c WHERE { VALUES ?item { ${batch.map((q) => `wd:${q}`).join(" ")} } ?item wdt:P625 ?c }`;
    for (const b of await sparql(query)) {
      const q = b.item.value.split("/").pop()!;
      const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(b.c.value);
      if (!m) continue;
      out.set(q, [...(out.get(q) ?? []), { lng: Number(m[1]), lat: Number(m[2]) }]);
    }
    process.stdout.write(`\r${Math.min(i + 250, ids.length)}/${ids.length}`);
    await sleep(1_500);
  }
  process.stdout.write("\n");
  return out;
}

const files = readdirSync(DIR).filter((f) => /^[a-z]{2}\.json$/.test(f));
const data = new Map<string, File>();
for (const f of files) {
  const j = JSON.parse(readFileSync(join(DIR, f), "utf8")) as File;
  if (Array.isArray(j.places)) data.set(f, j);
}
const ids = [...new Set([...data.values()].flatMap((j) => j.places.map((p) => p.wikidata).filter((q): q is string => Boolean(q))))];
console.log(`${ids.length} wikidata items in ${data.size} countries`);
const coords = await coordinates(ids);
const kinds = await classes(ids.filter((q) => !coords.has(q)));

let flagged = 0;
for (const [f, j] of data) {
  let changed = false;
  for (const p of j.places) {
    if (!p.wikidata) continue;
    const c = coords.get(p.wikidata);
    const nearest = c ? Math.min(...c.map((x) => km(p, x))) : null;
    if (nearest !== null && nearest <= FAR_KM) continue;
    // No coordinates: a topic only when Wikidata says what it is and that is not a kind of place.
    const kind = kinds.get(p.wikidata);
    if (nearest === null && (!kind || kind.some((k) => PLACE_CLASS.test(k)))) continue;
    flagged++;
    console.log(`${f} ${p.city} ${p.wikidata} ${nearest === null ? `not a place (${kind!.join("; ")})` : `${Math.round(nearest)} km away`} iconicity ${p.iconicity} :: ${p.nameLocal} :: he=${p.names.he ?? "-"}`);
    if (!write) continue;
    // Keep only the place's own names (the local and English OSM names); labels of the topic go.
    const own = new Set([p.nameLocal, p.names.en, p.names.local].filter(Boolean));
    p.names = Object.fromEntries(Object.entries(p.names).filter(([, v]) => own.has(v)));
    p.iconicity = 0.3;
    p.wikidata = null;
    delete p.summary;
    changed = true;
  }
  if (changed) writeFileSync(join(DIR, f), JSON.stringify(j) + "\n");
}
console.log(`${flagged} places point at a Wikidata item that is not them${write ? " (fixed)" : ""}`);
