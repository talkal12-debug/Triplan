import { z } from "zod";

/**
 * Restaurants and bars recommended by Wikivoyage's city articles (scripts/world/eat.mts),
 * per city slug. Plain Zod with no server-only import: the build script uses it too.
 */
export const guideVenueSchema = z.object({
  name: z.string(),
  kind: z.enum(["restaurant", "cafe", "bar", "pub", "nightclub", "music"]),
  /** The article section: "eat" (meals) or "drink" (evenings). */
  section: z.enum(["eat", "drink"]),
  /** Eat listings sit under Budget / Mid-range / Splurge. */
  band: z.enum(["budget", "mid", "splurge"]).nullable(),
  lat: z.number(),
  lng: z.number(),
  /** The listing's own description (English, CC BY-SA), shortened. */
  note: z.string().nullable(),
  price: z.string().nullable(),
  hours: z.string().nullable(),
  website: z.string().nullable(),
  wikidata: z.string().nullable(),
  /** The Wikivoyage article it comes from (a district article for big cities). */
  page: z.string(),
});
export type GuideVenue = z.infer<typeof guideVenueSchema>;

export const guideFileSchema = z.object({
  generatedAt: z.string(),
  source: z.string(),
  cities: z.record(z.string(), z.object({ page: z.string(), venues: z.array(guideVenueSchema) })),
});
export type GuideFile = z.infer<typeof guideFileSchema>;
