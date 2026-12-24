/**
 * Same-kind limits per day. Places of one kind sit close together (the squares of central
 * Tel Aviv, the beaches along a coast), so walking order alone would put all of them on one day
 * and leave the next day with the other kind. A day holds at most a few of each kind; the rest
 * wait for later days, which mixes the kinds across the stay. Museums have their own limit
 * (DayBudget.maxMuseums). Wished places are never held back by this. Client-safe, pure.
 */
const kindOfCategory: Record<string, string> = {
  square: "square",
  beach: "beach",
  church: "worship",
  shrine: "worship",
  temple: "worship",
  monument: "monument",
  landmark: "landmark",
  viewpoint: "viewpoint",
  park: "green",
  garden: "green",
  nature: "green",
  market: "market",
  shopping: "shopping",
  neighborhood: "neighborhood",
  castle: "castle",
  palace: "castle",
  tower: "tower",
  bridge: "bridge",
};

const maxPerDay: Record<string, number> = {
  square: 2,
  beach: 1,
  worship: 3,
  monument: 2,
  landmark: 3,
  viewpoint: 2,
  green: 2,
  market: 2,
  shopping: 2,
  neighborhood: 2,
  castle: 2,
  tower: 2,
  bridge: 2,
};

/** The kind a place counts as for the per-day limit, or null when unlimited here. */
export function kindOf(category: string): string | null {
  return kindOfCategory[category] ?? null;
}

/** Counts places per kind for one day and says whether another one still fits. */
export function kindCounter() {
  const counts = new Map<string, number>();
  return {
    fits(category: string): boolean {
      const kind = kindOf(category);
      return kind === null || (counts.get(kind) ?? 0) < (maxPerDay[kind] ?? Infinity);
    },
    add(category: string) {
      const kind = kindOf(category);
      if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    },
  };
}
