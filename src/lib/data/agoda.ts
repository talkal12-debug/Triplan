import "server-only";
import ids from "../../../data/agoda-cities.json";

/**
 * Agoda's numeric city ids by catalogue city slug (scripts/world/agoda-ids.mts). Its search
 * page takes the dates and party only with one; cities without an id get the city page.
 */
const agodaIds = ids as Record<string, number>;

export function agodaCityId(citySlug: string): number | undefined {
  return agodaIds[citySlug];
}
