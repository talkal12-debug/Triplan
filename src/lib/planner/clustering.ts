import { centroid, haversineKm, type LatLng } from "./geo";
import { kindCounter } from "./kinds";
import type { ScoredPlace } from "./scoring";
import type { TripPreferences } from "./types";

export type Cluster = {
  id: string;
  citySlug: string;
  center: LatLng;
  radiusKm: number;
  /** Members sorted by score desc. */
  members: ScoredPlace[];
  /** How much a day here is worth (clusterWorth). */
  value: number;
  /** Total visit minutes of members. */
  visitMinutes: number;
  indoorShare: number;
};

/** Neighbourhood radius for "walkable together", by effort. */
export function clusterEpsKm(prefs: TripPreferences): number {
  const base = { low: 0.8, medium: 1.2, high: 1.8 }[prefs.effort];
  return prefs.accessibility.length > 0 || prefs.party.infants > 0 ? base * 0.8 : base;
}

/**
 * DBSCAN on coordinates. Noise points become singleton clusters so nothing is lost;
 * the day assignment decides whether a lone place is worth the detour.
 */
export function clusterPlaces(items: ScoredPlace[], citySlug: string, epsKm: number, minPts = 2): Cluster[] {
  const n = items.length;
  const labels = new Array<number>(n).fill(-1); // -1 = unvisited/noise
  let clusterId = 0;

  const neighbours = (i: number) => {
    const out: number[] = [];
    for (let j = 0; j < n; j++) {
      if (i !== j && haversineKm(items[i].place, items[j].place) <= epsKm) out.push(j);
    }
    return out;
  };

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1) continue;
    const nb = neighbours(i);
    if (nb.length + 1 < minPts) continue; // noise for now
    clusterId += 1;
    labels[i] = clusterId;
    const queue = [...nb];
    while (queue.length) {
      const j = queue.shift()!;
      if (labels[j] === -1 || labels[j] === 0) {
        labels[j] = clusterId;
        const nb2 = neighbours(j);
        if (nb2.length + 1 >= minPts) queue.push(...nb2.filter((k) => labels[k] === -1));
      }
    }
  }
  // Singletons for the noise.
  for (let i = 0; i < n; i++) {
    if (labels[i] === -1) labels[i] = ++clusterId;
  }

  const groups = new Map<number, ScoredPlace[]>();
  labels.forEach((label, i) => {
    groups.set(label, [...(groups.get(label) ?? []), items[i]]);
  });

  // A dense city chains into one huge cluster (all of Manhattan, all of central Paris): a day drawn from it
  // would mix both ends of town. Cut such a cluster into day-sized pieces by area.
  const pieces: ScoredPlace[][] = [];
  for (const members of groups.values()) pieces.push(...splitOversized(members, epsKm));

  return pieces
    .map((members, index) => [index + 1, members] as const)
    .map(([label, members]) => {
      members.sort((a, b) => b.score - a.score || a.place.id.localeCompare(b.place.id));
      const center = centroid(members.map((m) => m.place));
      const radiusKm = Math.max(0, ...members.map((m) => haversineKm(center, m.place)));
      return {
        id: `${citySlug}-c${label}`,
        citySlug,
        center,
        radiusKm,
        members,
        value: clusterWorth(members),
        visitMinutes: members.reduce((s, m) => s + m.place.visitMinutes, 0),
        indoorShare: members.filter((m) => m.place.indoor).length / members.length,
      };
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
}

/** Places one day can hold, roughly: a cluster is worth its best few, not its length. */
const WORTH_TOP = 5;
/** A city icon (Eiffel Tower, Statue of Liberty) makes its area worth a day on its own. */
const ICON_BONUS = 0.5;

export function isIcon(m: ScoredPlace): boolean {
  return m.place.iconicity >= 0.97;
}

/**
 * How much a day in this cluster is worth: its best few places (as many of a kind as a day takes) plus a bonus per icon.
 * A plain sum would let a long list of minor museums outrank the area of the Eiffel Tower.
 */
export function clusterWorth(members: ScoredPlace[]): number {
  // Only what one day can hold counts: a coast of five beaches is worth one beach a day (kinds.ts).
  const kinds = kindCounter();
  let top = 0;
  let taken = 0;
  for (const m of [...members].sort((a, b) => b.score - a.score)) {
    if (taken >= WORTH_TOP) break;
    if (!kinds.fits(m.place.category)) continue;
    kinds.add(m.place.category);
    top += m.score;
    taken += 1;
  }
  return top + ICON_BONUS * members.filter(isIcon).length;
}

/** About a day of visits: a piece bigger than this is cut further. */
const DAY_MINUTES = 420;

/**
 * Splits a cluster that spans more than about two walking radii into k pieces (k-means on coordinates,
 * seeded deterministically: the best place first, then the place farthest from the seeds so far).
 */
export function splitOversized(members: ScoredPlace[], epsKm: number): ScoredPlace[][] {
  if (members.length < 6) return [members];
  const center = centroid(members.map((m) => m.place));
  const radius = Math.max(...members.map((m) => haversineKm(center, m.place)));
  const minutes = members.reduce((s, m) => s + m.place.visitMinutes, 0);
  if (radius <= 2 * epsKm) return [members];
  const k = Math.min(Math.floor(members.length / 2), Math.max(2, Math.ceil(minutes / DAY_MINUTES)));
  if (k < 2) return [members];
  const sorted = [...members].sort((a, b) => b.score - a.score || a.place.id.localeCompare(b.place.id));
  const seeds: LatLng[] = [{ lat: sorted[0].place.lat, lng: sorted[0].place.lng }];
  while (seeds.length < k) {
    let best = sorted[0];
    let bestD = -1;
    for (const m of sorted) {
      const d = Math.min(...seeds.map((s) => haversineKm(s, m.place)));
      if (d > bestD) [best, bestD] = [m, d];
    }
    seeds.push({ lat: best.place.lat, lng: best.place.lng });
  }
  let assign = new Array<number>(sorted.length).fill(0);
  for (let iter = 0; iter < 20; iter++) {
    const next = sorted.map((m) => {
      let bi = 0;
      let bd = Infinity;
      seeds.forEach((s, i) => {
        const d = haversineKm(s, m.place);
        if (d < bd) [bi, bd] = [i, d];
      });
      return bi;
    });
    const changed = next.some((v, i) => v !== assign[i]);
    assign = next;
    for (let i = 0; i < k; i++) {
      const pts = sorted.filter((_, j) => assign[j] === i).map((m) => m.place);
      if (pts.length) seeds[i] = centroid(pts);
    }
    if (!changed && iter > 0) break;
  }
  return seeds.map((_, i) => sorted.filter((_, j) => assign[j] === i)).filter((g) => g.length > 0);
}

/** Two clusters can share a day when their centres are close. */
export function clustersAdjacent(a: Cluster, b: Cluster, maxKm: number): boolean {
  return haversineKm(a.center, b.center) <= maxKm;
}
