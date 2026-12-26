import "server-only";
import pages from "../../../data/partner-pages.json";

/**
 * Partner landing pages that exist, by country code or catalogue city slug
 * (scripts/world/partner-pages.mts). These partners answer 404 for places they do not
 * serve, so a link is offered only where the page was found.
 */
type Pages = Record<"airalo" | "localrentCountry" | "localrent" | "kiwitaxi" | "welcomepickups", Record<string, string | null>>;
const data = pages as Pages;

export const airaloPath = (countryCode: string) => data.airalo[countryCode] ?? null;
/** The city page, else the country page, else nothing. */
export const localrentPath = (citySlug: string, countryCode: string) => data.localrent[citySlug] ?? data.localrentCountry[countryCode] ?? null;
export const kiwitaxiPath = (citySlug: string) => data.kiwitaxi[citySlug] ?? null;
export const welcomePickupsPath = (citySlug: string) => data.welcomepickups[citySlug] ?? null;
