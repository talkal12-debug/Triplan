import { z } from "zod";

/**
 * Travel partners: the shapes shared by the API and the pages (client-safe).
 *
 * A post is "looking for a partner" for the whole trip, one city (leg), one activity, shared
 * costs, an evening or Shabbat meal, a family with kids of similar ages, or a question for
 * someone who was there. Only signed-in adults see posts; contact opens after the author
 * accepts a request, and then the request is the conversation.
 */
export const postKinds = ["trip", "leg", "activity", "costs", "meetup", "shabbat", "family", "ask"] as const;
export type PostKind = (typeof postKinds)[number];

export const genders = ["female", "male", "other", "undisclosed"] as const;
export type Gender = (typeof genders)[number];

export const costItems = ["car", "driver", "taxi", "tour", "room"] as const;
export type CostItem = (typeof costItems)[number];

export const reportReasons = ["harassment", "fake", "commercial", "inappropriate", "safety", "other"] as const;
export type ReportReason = (typeof reportReasons)[number];

export const MIN_AGE = 18;
/** Reports from this many different travellers hide a post (or every post of a traveller) until the admin looks. */
export const HIDE_AFTER_REPORTS = 2;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * Contact details in public text (posts, profiles, the first request): an email, a link, or a phone
 * number (9+ digits, spaces and dashes allowed, so dates like 2027-04-01 pass). Details are swapped
 * in the conversation, after both sides agreed to talk.
 */
export function hasContact(text: string): boolean {
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) return true;
  if (/(https?:\/\/|www\.)\S+/i.test(text) || /\b[a-z0-9-]+\.(com|net|org|me|io|co|ly|gl|il)\/\S*/i.test(text)) return true;
  if (/\b(wa\.me|t\.me|instagram\.com|facebook\.com)\b/i.test(text)) return true;
  for (const m of text.match(/\+?\d[\d\s().-]{7,}\d/g) ?? []) if (m.replace(/\D/g, "").length >= 9) return true;
  return false;
}
const noContact = (s: string) => !hasContact(s);
const CONTACT = "contact_details";
const names = z.record(z.string(), z.string().max(120)).refine((n) => typeof n.en === "string" && n.en.length > 0, "names.en required");

export const profileInputSchema = z.object({
  displayName: z.string().trim().min(2).max(40).refine(noContact, CONTACT),
  birthYear: z.number().int().min(1920).max(new Date().getUTCFullYear()),
  gender: z.enum(genders),
  languages: z.array(z.string().regex(/^[a-z]{2}$/)).min(1).max(8),
  bio: z.string().trim().max(500).refine(noContact, CONTACT).default(""),
  /** The rules and safety page was read and accepted. */
  acceptRules: z.literal(true),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const wantsSchema = z.object({
  /** Empty = anyone. */
  genders: z.array(z.enum(genders)).max(4).default([]),
  ageMin: z.number().int().min(MIN_AGE).max(99).nullable().default(null),
  ageMax: z.number().int().min(MIN_AGE).max(99).nullable().default(null),
  /** family posts: the ages of the author's children */
  kidsAges: z.array(z.number().int().min(0).max(17)).max(8).default([]),
});
export type Wants = z.infer<typeof wantsSchema>;

export const postInputSchema = z
  .object({
    kind: z.enum(postKinds),
    tripId: z.string().max(60).nullable().default(null),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    citySlug: z.string().max(80).nullable().default(null),
    cityNames: names,
    placeId: z.string().max(120).nullable().default(null),
    placeNames: names.nullable().default(null),
    costItem: z.enum(costItems).nullable().default(null),
    startDate: isoDate,
    endDate: isoDate,
    text: z.string().trim().min(10).max(1000).refine(noContact, CONTACT),
    wants: wantsSchema,
  })
  .refine((p) => p.endDate >= p.startDate, { message: "endDate before startDate", path: ["endDate"] })
  .refine((p) => p.kind !== "activity" || p.placeNames, { message: "activity needs a place", path: ["placeNames"] })
  .refine((p) => p.kind !== "costs" || p.costItem, { message: "costs needs an item", path: ["costItem"] });
export type PostInput = z.infer<typeof postInputSchema>;

export const requestInputSchema = z.object({ message: z.string().trim().min(2).max(500).refine(noContact, CONTACT) });
export const messageInputSchema = z.object({ body: z.string().trim().min(1).max(2000) });
export const reportInputSchema = z.object({
  /** The public profile id of the traveller reported */
  profileId: z.string().min(1),
  postId: z.string().nullable().default(null),
  reason: z.enum(reportReasons),
  note: z.string().trim().max(500).default(""),
});

/** What other travellers see of someone: no email, no birth date, no account id beyond an opaque handle. */
export type PublicProfile = {
  id: string;
  displayName: string;
  age: number;
  gender: Gender;
  languages: string[];
  bio: string;
  memberSince: string;
};

export type PostView = {
  id: string;
  kind: PostKind;
  countryCode: string;
  citySlug: string | null;
  cityNames: Record<string, string>;
  placeId: string | null;
  placeNames: Record<string, string> | null;
  costItem: CostItem | null;
  startDate: string;
  endDate: string;
  text: string;
  wants: Wants;
  status: "open" | "closed" | "hidden" | "removed";
  createdAt: string;
  author: PublicProfile;
  mine: boolean;
  /** The viewer's own request on this post, if any */
  myRequest: { id: string; status: RequestStatus } | null;
  /** For the author: how many requests wait for an answer */
  pending?: number;
};

export const requestStatuses = ["pending", "accepted", "declined", "withdrawn", "closed"] as const;
export type RequestStatus = (typeof requestStatuses)[number];

export type ConversationView = {
  id: string;
  status: RequestStatus;
  post: Pick<PostView, "id" | "kind" | "countryCode" | "cityNames" | "placeNames" | "startDate" | "endDate">;
  /** The other side */
  other: PublicProfile;
  /** true when the viewer wrote the request */
  sentByMe: boolean;
  message: string;
  lastAt: string;
  unread: number;
};

export type MessageView = { id: string; mine: boolean; body: string; createdAt: string };

/** The moderation page: one traveller with open reports, their reports and recent posts. */
export type AdminCase = {
  profile: PublicProfile & { suspended: boolean };
  reports: { id: string; reason: string; note: string; createdAt: string; postId: string | null; reporter: string }[];
  posts: { id: string; kind: string; status: string; text: string; city: string; startDate: string }[];
};
