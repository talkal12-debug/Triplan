import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/**
 * Places whose OSM wikidata tag named a topic rather than the place (scripts/world/wikidata-places.mts):
 * they keep their own names and lose the topic's fame, labels and Wikipedia lead.
 */
describe("world places tagged with a topic's Wikidata item", () => {
  it("does not rank Warsaw's Quaker meeting house as the city's top sight", async () => {
    const { getWorldPlaces } = await import("@/lib/data/world");
    const warsaw = getWorldPlaces("PL", "warsaw");
    const quakers = warsaw.find((p) => p.nameLocal === "Religijne Towarzystwo Przyjaciół w Polsce");
    expect(quakers).toBeDefined();
    expect(quakers!.iconicity).toBeLessThanOrEqual(0.5);
    expect(quakers!.wikidata).toBeNull();
    expect(quakers!.summary?.he).toBeUndefined();
    expect(quakers!.names.he).toBe("בית ההתכנסות של הקווייקרים");
    const top = [...warsaw].sort((a, b) => b.iconicity - a.iconicity)[0];
    expect(top.id).not.toBe(quakers!.id);
  });

  it("keeps the rank of real landmarks whose tag named a person (Raj Ghat, Delhi) but drops the biography", async () => {
    const { getWorldPlaces } = await import("@/lib/data/world");
    const rajGhat = getWorldPlaces("IN", "delhi").find((p) => p.id === "in-delhi-raj-ghat-1448399385");
    expect(rajGhat?.iconicity).toBeGreaterThanOrEqual(0.9);
    expect(rajGhat?.summary).toBeUndefined();
  });
});
