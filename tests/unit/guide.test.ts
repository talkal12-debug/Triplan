import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArticle, plain } from "@/lib/data/wikivoyage";
import { guideFileSchema } from "@/lib/data/guide-schema";
import { guideFor, samePlace } from "@/lib/data/guide";

vi.mock("server-only", () => ({}));

const ARTICLE = `
== See ==
* {{see | name=Museum | lat=1 | long=1 }}

== Eat ==
=== Budget ===
* {{eat | name=Mama's Kitchen | lat=-1.28 | long=36.82 | price={{KES|300}} | lastedit=2025-01-01
| content=A [[Kenya|Kenyan]] canteen with '''great''' ugali. Very popular with office workers at lunch.
}}
* {{eat | name=No Coordinates Diner | content=Somewhere. }}
=== Splurge ===
* {{eat | name=The Carnivore | lat=-1.33 | long=36.76 | url=https://example.com | content=Game meat roasted over charcoal.}}
* {{eat | name=Old Place | lat=-1.3 | long=36.8 | lastedit=2009-05-01 | content=Fine. }}

== Drink ==
=== Clubs ===
* {{drink | name=Club Neon | lat=-1.29 | long=36.82 | content=Dance floor until dawn. }}
* {{drink | name=Velvet | lat=-1.29 | long=36.83 | content=A strip club. }}
=== Bars ===
* {{drink | name=Brew Bistro | lat=-1.26 | long=36.80 | content=Craft beer pub with live music on Fridays. }}

== Sleep ==
* {{sleep | name=Hotel | lat=1 | long=1 }}
`;

describe("Wikivoyage listings", () => {
  const venues = parseArticle(ARTICLE, "Nairobi");

  it("reads only the Eat and Drink sections, with the price band from the subheading", () => {
    expect(venues.map((v) => v.name)).toEqual(["Mama's Kitchen", "The Carnivore", "Club Neon", "Brew Bistro"]);
    expect(venues.find((v) => v.name === "Mama's Kitchen")).toMatchObject({ section: "eat", kind: "restaurant", band: "budget", page: "Nairobi" });
    expect(venues.find((v) => v.name === "The Carnivore")).toMatchObject({ band: "splurge", website: "https://example.com" });
  });

  it("drops listings without coordinates, adult venues and listings not edited since before 2015", () => {
    const names = venues.map((v) => v.name);
    expect(names).not.toContain("No Coordinates Diner");
    expect(names).not.toContain("Velvet");
    expect(names).not.toContain("Old Place");
  });

  it("classifies drinks and turns wiki markup into plain text", () => {
    expect(venues.find((v) => v.name === "Club Neon")?.kind).toBe("nightclub");
    expect(venues.find((v) => v.name === "Brew Bistro")?.kind).toBe("music");
    expect(venues[0].note).toBe("A Kenyan canteen with great ugali. Very popular with office workers at lunch.");
    expect(plain("[[Rome|the city]] {{ref}}'''bold'''")).toBe("the city bold");
  });

  it("treats two branches of a chain, or one place under two names, as the same suggestion", () => {
    expect(samePlace({ name: "Hot dishes", lat: -1.283, lng: 36.82 }, { name: "Hot dishes restaurant", lat: -1.29, lng: 36.825 })).toBe(true);
    expect(samePlace({ name: "The Carnivore", lat: -1.33, lng: 36.76 }, { name: "Carnivore Restaurant", lat: -1.3301, lng: 36.7601 })).toBe(true);
    expect(samePlace({ name: "Java House", lat: -1.28, lng: 36.82 }, { name: "Havana", lat: -1.2801, lng: 36.8201 })).toBe(false);
  });
});

describe("shipped guide files", () => {
  const dir = join(process.cwd(), "data", "eat");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];

  it("are valid and recommend restaurants in Nairobi, including Carnivore", () => {
    for (const f of files) guideFileSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8")));
    const nairobi = guideFor("KE", "nairobi");
    expect(nairobi?.venues.some((v) => /carnivore/i.test(v.name))).toBe(true);
  });

  it("never offers a place that its own description warns against", () => {
    for (const f of files) {
      const file = guideFileSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8")));
      for (const slug of Object.keys(file.cities)) {
        for (const v of guideFor(f.slice(0, 2), slug)?.venues ?? []) expect(v.note ?? "", `${slug} ${v.name}`).not.toMatch(/do not expect|overpriced/i);
      }
    }
  });
});
