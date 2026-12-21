import type { GuideVenue } from "./guide-schema";

/**
 * Wikivoyage article text -> restaurant and bar listings (the "Eat" and "Drink" sections).
 * Pure functions, shared by the build script (scripts/world/eat.mts) and the tests.
 */
/** Top-level template calls named eat/drink/listing, with balanced braces. */
export function templates(text: string): { at: number; body: string }[] {
  const out: { at: number; body: string }[] = [];
  const re = /\{\{\s*(eat|drink|listing)\s*\|/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let depth = 0;
    let i = m.index;
    for (; i < text.length - 1; i++) {
      if (text[i] === "{" && text[i + 1] === "{") { depth++; i++; }
      else if (text[i] === "}" && text[i + 1] === "}") { depth--; i++; if (depth === 0) break; }
    }
    out.push({ at: m.index, body: text.slice(m.index + m[0].length, i - 1) });
    re.lastIndex = i;
  }
  return out;
}

/** Split "a=1|b=[[x|y]]|c={{t|z}}" at top-level pipes. */
export function params(body: string): Record<string, string> {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "{{" || two === "[[") { depth++; cur += two; i++; continue; }
    if (two === "}}" || two === "]]") { depth--; cur += two; i++; continue; }
    if (body[i] === "|" && depth === 0) { parts.push(cur); cur = ""; continue; }
    cur += body[i];
  }
  parts.push(cur);
  const out: Record<string, string> = {};
  for (const p of parts) {
    const k = p.indexOf("=");
    if (k > 0) out[p.slice(0, k).trim().toLowerCase()] = p.slice(k + 1).trim();
  }
  return out;
}

/** Wiki markup -> plain text. */
export function plain(s: string): string {
  return s
    .replace(/<ref[\s\S]*?(<\/ref>|\/>)/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\{\{\s*(?:US\$|USD|EUR|€|£|price|currency)[^}]*?\|([^}|]+)\}\}/gi, "$1")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, "$1")
    .replace(/\[https?:\/\/\S+\]/g, "")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function firstSentences(s: string, max = 190): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
  return end > 60 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
}

export const ADULT = /strip ?(club|tease|joint)|brothel|escort|gentlemen'?s club|erotic|lap ?danc|hostess bar|sex (club|show)|red light|prostitut/i;

export function band(h3: string, price: string): GuideVenue["band"] {
  const s = `${h3} ${price}`.toLowerCase();
  if (/budget|cheap|inexpensive|street food|low.?cost/.test(s)) return "budget";
  if (/mid|moderate/.test(s)) return "mid";
  if (/splurge|upscale|expensive|fine dining|high.?end|luxury/.test(s)) return "splurge";
  return null;
}

export function kindOf(section: "eat" | "drink", h3: string, name: string, content: string): GuideVenue["kind"] {
  const s = `${h3} ${name} ${content.slice(0, 120)}`.toLowerCase();
  if (section === "eat") return /\bcaf[eé]s?(?![a-z])|coffee|bakery|patisserie|pâtisserie|tea ?room|gelat|ice cream/.test(`${h3} ${name}`.toLowerCase()) ? "cafe" : "restaurant";
  if (/night ?club|\bclubs?\b|disco|dance/.test(s)) return "nightclub";
  if (/live music|jazz|blues|concert|music venue|\bfado\b|tango show/.test(s)) return "music";
  if (/\bpubs?\b|brew|tavern|beer hall/.test(s)) return "pub";
  if (/\bcaf[eé]s?(?![a-z])|coffee|tea ?house|tea ?room/.test(`${h3} ${name}`.toLowerCase())) return "cafe";
  return "bar";
}

/** Listings of one article's Eat and Drink sections. */
export function parseArticle(text: string, page: string): GuideVenue[] {
  const heads = [...text.matchAll(/^(={2,4})\s*(.+?)\s*\1\s*$/gm)].map((m) => ({ at: m.index ?? 0, level: m[1].length, title: m[2] }));
  const out: GuideVenue[] = [];
  for (const t of templates(text)) {
    const before = heads.filter((h) => h.at < t.at);
    const h2 = [...before].reverse().find((h) => h.level === 2);
    if (!h2) continue;
    const section = /^eat/i.test(h2.title) ? "eat" : /^drink/i.test(h2.title) ? "drink" : null;
    if (!section) continue;
    const h3 = [...before].reverse().find((h) => h.level >= 3 && h.at > h2.at)?.title ?? "";
    const f = params(t.body);
    const name = plain(f.name ?? "").replace(/[:\s]+$/, "");
    const lat = Number(f.lat);
    const lng = Number(f.long ?? f.lon ?? f.lng);
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) continue;
    const content = plain(f.content ?? f.description ?? "");
    if (ADULT.test(`${name} ${content} ${h3}`)) continue;
    const year = Number((f.lastedit ?? "").slice(0, 4));
    if (year && year < 2015) continue;
    const price = plain(f.price ?? "");
    const url = (f.url ?? "").trim();
    out.push({
      name,
      kind: kindOf(section, h3, name, content),
      section,
      band: section === "eat" ? band(h3, price) : null,
      lat: Math.round(lat * 1e5) / 1e5,
      lng: Math.round(lng * 1e5) / 1e5,
      note: content ? firstSentences(content) : null,
      price: price && price.length <= 80 ? price : null,
      hours: (() => { const h = plain(f.hours ?? ""); return h && h.length <= 80 ? h : null; })(),
      website: /^https?:\/\//.test(url) ? url : null,
      wikidata: /^Q\d+$/.test(f.wikidata ?? "") ? f.wikidata! : null,
      page,
    });
  }
  return out;
}

