import { z } from "zod";
import { metroCode } from "@/lib/data/metro-codes";

/**
 * Every outbound booking link is built here and only here, so affiliate ids,
 * disclosure labelling and rel="sponsored" are applied consistently.
 * Without affiliate ids the links are plain search links (the disclosure page says so).
 *
 * Every link is a deep link into the partner's search for the trip's city, dates
 * and party, so the traveller lands on results and not on a home page.
 */

export const affiliateProviders = [
  "booking",
  "hotelscom",
  "agoda",
  "hostelworld",
  "getyourguide",
  "viator",
  "tiqets",
  "klook",
  "kiwi",
  "skyscanner",
  "googleflights",
  "kayak",
  "momondo",
  "tripcom",
  "rentalcars",
  "discovercars",
  "ticketmaster",
  "eventbrite",
  "songkick",
  "residentadvisor",
  "aviasales",
  "localrent",
  "kiwitaxi",
  "welcomepickups",
  "airalo",
] as const;
export type AffiliateProvider = (typeof affiliateProviders)[number];

export const affiliateLinkSchema = z.object({
  provider: z.enum(affiliateProviders),
  kind: z.enum(["hotel", "ticket", "flight", "car", "event", "transfer", "esim"]),
  url: z.string().url(),
  /** true when an affiliate id was applied */
  affiliate: z.boolean(),
});
export type AffiliateLink = z.infer<typeof affiliateLinkSchema>;

/**
 * Tracking parameters per partner. The well-known ones have their own field;
 * `query` holds any partner's extra tracking query string verbatim (what the
 * partner dashboard's link generator prints, e.g. "cid=123&tag=triplan"), for
 * programs whose parameters differ per network (Impact, Travelpayouts, ...).
 */
export type AffiliateIds = {
  bookingAid?: string;
  getYourGuidePartnerId?: string;
  viatorPid?: string;
  tiqetsPartner?: string;
  klookAid?: string;
  kiwiAffilId?: string;
  query?: Partial<Record<AffiliateProvider, string>>;
  /**
   * Redirect-link template per partner, for programs run through a network that
   * tracks by sending the click through its own domain (CJ for Booking.com,
   * Travelpayouts for Kiwi.com, Impact for Skyscanner / Hotels.com / Ticketmaster).
   * Must contain "{url}", which is replaced by the encoded deep link, e.g.
   * "https://www.anrdoezrs.net/click-1234567-7654321?url={url}".
   */
  wrap?: Partial<Record<AffiliateProvider, string>>;
};

export type HotelQuery = {
  city: string;
  countryName?: string;
  /** ISO 3166-1 alpha-2, for partners whose URLs are keyed by country (Agoda city pages). */
  countryCode?: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  childrenAges: number[];
  type?: string;
  /** Agoda's numeric city id (data/agoda-cities.json): only its search page takes dates, and only with this id. */
  agodaCityId?: number;
  /** Catalogue slug ("london"): Agoda's city pages follow it, while English names can be "Greater London". */
  citySlug?: string;
};

export type TicketQuery = {
  placeName: string;
  city: string;
  date: string;
};

export type FlightQuery = {
  /** Where the traveller flies from (city name); empty = let the site ask */
  originCity: string;
  /** Kiwi names places "city-country" ("tel-aviv-israel"): a bare city name lands on its home page. */
  originCountryName?: string;
  destinationCity: string;
  destinationCountryName?: string;
  /** Airport codes, when known (see src/lib/data/airports.ts). Skyscanner only works with codes. */
  originIata?: string | null;
  destinationIata?: string | null;
  departDate: string;
  returnDate: string;
  adults: number;
  /** Ages 2-17 (Skyscanner and Kayak price children by age). */
  childrenAges: number[];
  /** Under 2, on a parent's lap. */
  infants: number;
};

export type CarQuery = {
  pickUpCity: string;
  dropOffCity: string;
  countryName?: string;
  pickUpDate: string;
  dropOffDate: string;
  /** City centres: Rentalcars searches by coordinates (a place name alone shows an error page). */
  pickUpPoint?: { lat: number; lng: number };
  dropOffPoint?: { lat: number; lng: number };
  /** Driver age matters for most rental sites; adults' default is fine. */
  driverAge?: number;
  /** Localrent's page for the pick-up city or its country ("en/georgia/tbilisi/"), when it serves the place (data/partner-pages.json). */
  localrentPath?: string | null;
};

/** Arrival helpers: airport transfer pages for the first city and eSIM pages per country (paths from data/partner-pages.json). */
export type ArrivalQuery = {
  kiwitaxiPath?: string | null;
  welcomePickupsPath?: string | null;
  airaloPaths?: string[];
};

const enc = encodeURIComponent;
const compact = (s: string) => s.trim().replace(/\s+/g, " ");
/** "Tel Aviv" -> "tel-aviv" (Kiwi / Discover Cars style path segments). */
const slug = (s: string) =>
  compact(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Travelpayouts programs the TripZazu project is approved for: [campaign_id, p] as the
 * dashboard's link builder prints them (Tools > Links, "Full link"). marker is the account
 * id and trs the project id; both are public by design (they appear in every link).
 * A click goes through tp.media, which records it and redirects to the deep link.
 * Booking.com, Agoda, GetYourGuide, Viator and the other big programs open only after
 * the site has 1,000 visitors a month for three months; add them here when approved.
 */
export const TRAVELPAYOUTS = {
  marker: "828523",
  trs: "623654",
  programs: {
    klook: [137, 4110],
    tiqets: [89, 2074],
    aviasales: [100, 4114],
    localrent: [87, 2043],
    kiwitaxi: [1, 647],
    welcomepickups: [627, 8919],
    airalo: [541, 8310],
  } as Partial<Record<AffiliateProvider, readonly [number, number]>>,
};

/** The tp.media redirect template for an approved program. */
export function travelpayoutsTemplate(provider: AffiliateProvider): string | undefined {
  const prog = TRAVELPAYOUTS.programs[provider];
  if (!prog) return undefined;
  return `https://tp.media/r?campaign_id=${prog[0]}&marker=${TRAVELPAYOUTS.marker}&p=${prog[1]}&trs=${TRAVELPAYOUTS.trs}&u={url}`;
}

/** Appends the partner's tracking query (if configured) and reports whether it did. */
function withTracking(url: string, provider: AffiliateProvider, ids: AffiliateIds, known?: string): { url: string; affiliate: boolean } {
  const extra = ids.query?.[provider]?.replace(/^[?&]/, "");
  const template = wrapTemplate(ids.wrap?.[provider]);
  if (!known && !extra && !template) return { url, affiliate: false };
  const sep = url.includes("?") ? "&" : "?";
  const tracked = `${url}${known ? `${sep}${known}` : ""}${extra ? `${known ? "&" : sep}${extra}` : ""}`;
  // A network redirect link carries the tracking itself; the partner's own id (if any) stays on the deep link.
  if (template) return { url: template.replace("{url}", enc(tracked)), affiliate: true };
  return { url: tracked, affiliate: true };
}

/** A usable redirect template: an https URL with exactly one "{url}" slot. Anything else is ignored. */
export function wrapTemplate(t: string | undefined): string | undefined {
  const v = t?.trim();
  if (!v || !v.startsWith("https://") || v.split("{url}").length !== 2) return undefined;
  return v;
}

export function hotelLinks(q: HotelQuery, ids: AffiliateIds = {}): AffiliateLink[] {
  const dest = compact(q.countryName ? `${q.city}, ${q.countryName}` : q.city);
  const ages = q.childrenAges.map((a) => `&age=${a}`).join("");
  // Hostelworld's search needs its own place ids (a name answers 404), so hostels and campsites are the
  // Booking.com search filtered to that property type (ht_id 203 = hostels, 214 = campsites).
  const propertyFilter = q.type === "hostel" || q.type === "camping" ? `&nflt=${enc(`ht_id=${q.type === "hostel" ? 203 : 214}`)}` : "";
  const booking = withTracking(
    `https://www.booking.com/searchresults.html?ss=${enc(dest)}&checkin=${q.checkIn}&checkout=${q.checkOut}&group_adults=${q.adults}&group_children=${q.childrenAges.length}${ages}&no_rooms=1${propertyFilter}`,
    "booking",
    ids,
    ids.bookingAid ? `aid=${enc(ids.bookingAid)}` : undefined,
  );
  const hotelscom = withTracking(
    `https://www.hotels.com/Hotel-Search?destination=${enc(dest)}&startDate=${q.checkIn}&endDate=${q.checkOut}&adults=${q.adults}${q.childrenAges.length ? `&children=${q.childrenAges.map((a) => `1_${a}`).join(",")}` : ""}`,
    "hotelscom",
    ids,
  );
  // Agoda's search takes dates and party only with its city id; without one, the city page (which asks for dates).
  const nights = Math.max(1, Math.round((Date.parse(q.checkOut) - Date.parse(q.checkIn)) / 86_400_000));
  const agodaParty = `adults=${q.adults}&children=${q.childrenAges.length}${q.childrenAges.length ? `&childAges=${q.childrenAges.join(",")}` : ""}&rooms=1`;
  const agodaUrl = q.agodaCityId
    ? `https://www.agoda.com/search?city=${q.agodaCityId}&checkIn=${q.checkIn}&los=${nights}&${agodaParty}`
    : `https://www.agoda.com/${q.countryCode ? `city/${q.citySlug ?? slug(q.city)}-${q.countryCode.toLowerCase()}.html` : "search"}?checkIn=${q.checkIn}&los=${nights}&${agodaParty}`;
  const agoda = withTracking(agodaUrl, "agoda", ids);
  const links: AffiliateLink[] = [
    { provider: "booking", kind: "hotel", ...booking },
    { provider: "hotelscom", kind: "hotel", ...hotelscom },
    { provider: "agoda", kind: "hotel", ...agoda },
  ];
  return links;
}

export function ticketLinks(q: TicketQuery, ids: AffiliateIds = {}): AffiliateLink[] {
  const query = compact(`${q.placeName} ${q.city}`);
  const gyg = withTracking(
    `https://www.getyourguide.com/s/?q=${enc(query)}&date_from=${q.date}&date_to=${q.date}`,
    "getyourguide",
    ids,
    ids.getYourGuidePartnerId ? `partner_id=${enc(ids.getYourGuidePartnerId)}` : undefined,
  );
  const tiqets = withTracking(`https://www.tiqets.com/en/search?q=${enc(query)}`, "tiqets", ids, ids.tiqetsPartner ? `partner=${enc(ids.tiqetsPartner)}` : undefined);
  const viator = withTracking(`https://www.viator.com/searchResults/all?text=${enc(query)}`, "viator", ids, ids.viatorPid ? `pid=${enc(ids.viatorPid)}&mcid=42383&medium=link` : undefined);
  const klook = withTracking(`https://www.klook.com/search/result/?query=${enc(query)}&date_range=${q.date}`, "klook", ids, ids.klookAid ? `aid=${enc(ids.klookAid)}` : undefined);
  // Partners that pay a commission come first; among the rest, the ones that open on the day.
  const links: AffiliateLink[] = [
    { provider: "klook", kind: "ticket", ...klook },
    { provider: "getyourguide", kind: "ticket", ...gyg },
    { provider: "tiqets", kind: "ticket", ...tiqets },
    { provider: "viator", kind: "ticket", ...viator },
  ];
  return earningFirst(links);
}

/** Skyscanner's childrenv2: every child's age, infants as 0 ("7-0"). */
const childAges = (q: FlightQuery) => [...q.childrenAges, ...Array.from({ length: q.infants }, () => 0)].join("-");

export function flightLinks(q: FlightQuery, ids: AffiliateIds = {}): AffiliateLink[] {
  const children = q.childrenAges.length;
  const from = q.originCity ? slug(q.originCountryName ? `${q.originCity} ${q.originCountryName}` : q.originCity) : "anywhere";
  const to = slug(q.destinationCountryName ? `${q.destinationCity} ${q.destinationCountryName}` : q.destinationCity);
  const kiwi = withTracking(
    `https://www.kiwi.com/en/search/results/${from}/${to}/${q.departDate}/${q.returnDate}?adults=${q.adults}&children=${children}${q.infants ? `&infants=${q.infants}` : ""}`,
    "kiwi",
    ids,
    ids.kiwiAffilId ? `affilid=${enc(ids.kiwiAffilId)}` : undefined,
  );
  const links: AffiliateLink[] = [];
  if (q.originIata && q.destinationIata) {
    // Aviasales: /search/<from><ddmm><to><ddmm><adults><children><infants>, city codes so every airport is searched.
    const ddmm = (d: string) => `${d.slice(8, 10)}${d.slice(5, 7)}`;
    const kids = q.childrenAges.length;
    const pax = `${q.adults}${kids || q.infants ? kids : ""}${q.infants ? q.infants : ""}`;
    const aviasales = withTracking(
      `https://www.aviasales.com/search/${metroCode(q.originIata)}${ddmm(q.departDate)}${metroCode(q.destinationIata)}${ddmm(q.returnDate)}${pax}`,
      "aviasales",
      ids,
    );
    links.push({ provider: "aviasales", kind: "flight", ...aviasales });
  }
  links.push({ provider: "kiwi", kind: "flight", ...kiwi });
  // Skyscanner's URL form is /flights/<origin code>/<destination code>/<yymmdd>/<yymmdd>/ and answers 404 to names.
  if (q.originIata && q.destinationIata) {
    const yymmdd = (d: string) => d.slice(2).replaceAll("-", "");
    const skyscanner = withTracking(
      // adults/children are ignored (1 adult is shown); the v2 names take a count and the children's ages.
      `https://www.skyscanner.net/transport/flights/${q.originIata.toLowerCase()}/${q.destinationIata.toLowerCase()}/${yymmdd(q.departDate)}/${yymmdd(q.returnDate)}/?adultsv2=${q.adults}${childAges(q) ? `&childrenv2=${enc(childAges(q).replaceAll("-", "|"))}` : ""}&rtn=1`,
      "skyscanner",
      ids,
    );
    links.push({ provider: "skyscanner", kind: "flight", ...skyscanner });
  }
  // Google Flights takes a sentence; codes when we have them, else the city names. No affiliate program.
  const google = withTracking(
    `https://www.google.com/travel/flights?q=${enc(`Flights ${q.originIata || q.originCity ? `from ${q.originIata || q.originCity} ` : ""}to ${q.destinationIata ?? q.destinationCity} on ${q.departDate} through ${q.returnDate}`)}`,
    "googleflights",
    ids,
  );
  links.push({ provider: "googleflights", kind: "flight", ...google });
  if (q.originIata && q.destinationIata) {
    // Kayak and Momondo share one URL form (/ORIG-DEST/date/date/<n>adults/children-<ages>) and take city
    // codes, so every airport of the city is searched. A lap infant is "1L".
    const pair = `${metroCode(q.originIata)}-${metroCode(q.destinationIata)}`;
    const kids = [...q.childrenAges.map(String), ...Array.from({ length: q.infants }, () => "1L")];
    const party = `${q.adults}adults${kids.length ? `/children-${kids.join("-")}` : ""}`;
    const kayak = withTracking(`https://www.kayak.com/flights/${pair}/${q.departDate}/${q.returnDate}/${party}?sort=bestflight_a`, "kayak", ids);
    const momondo = withTracking(`https://www.momondo.com/flight-search/${pair}/${q.departDate}/${q.returnDate}/${party}?sort=bestflight_a`, "momondo", ids);
    // Trip.com searches by city code (LON, not LHR) and, in English, lowercase.
    const tripcom = withTracking(
      `https://www.trip.com/flights/showfarefirst?dcity=${metroCode(q.originIata).toLowerCase()}&acity=${metroCode(q.destinationIata).toLowerCase()}&ddate=${q.departDate}&rdate=${q.returnDate}&triptype=rt&class=y&quantity=${q.adults}${children ? `&childqty=${children}` : ""}${q.infants ? `&babyqty=${q.infants}` : ""}`,
      "tripcom",
      ids,
    );
    links.push({ provider: "kayak", kind: "flight", ...kayak }, { provider: "momondo", kind: "flight", ...momondo }, { provider: "tripcom", kind: "flight", ...tripcom });
  }
  return earningFirst(links);
}

export function carLinks(q: CarQuery, ids: AffiliateIds = {}): AffiliateLink[] {
  const pick = compact(q.countryName ? `${q.pickUpCity}, ${q.countryName}` : q.pickUpCity);
  const drop = compact(q.countryName ? `${q.dropOffCity}, ${q.countryName}` : q.dropOffCity);
  const age = q.driverAge ?? 35;
  // Rentalcars shows "something went wrong" for a place name; with coordinates it lists the cars.
  const at = (p: { lat: number; lng: number }) => enc(`${p.lat.toFixed(4)},${p.lng.toFixed(4)}`);
  const where = q.pickUpPoint
    ? `coordinates=${at(q.pickUpPoint)}${q.dropOffPoint ? `&dropCoordinates=${at(q.dropOffPoint)}` : ""}`
    : `location=${enc(pick)}&dropLocation=${enc(drop)}`;
  const rentalcars = withTracking(
    `https://www.rentalcars.com/search-results?${where}&puDay=${Number(q.pickUpDate.slice(8))}&puMonth=${Number(q.pickUpDate.slice(5, 7))}&puYear=${q.pickUpDate.slice(0, 4)}&puHour=10&puMinute=0&doDay=${Number(q.dropOffDate.slice(8))}&doMonth=${Number(q.dropOffDate.slice(5, 7))}&doYear=${q.dropOffDate.slice(0, 4)}&doHour=10&doMinute=0&driversAge=${age}`,
    "rentalcars",
    ids,
  );
  const discover = withTracking(
    `https://www.discovercars.com/${q.countryName ? `${slug(q.countryName)}/` : ""}${slug(q.pickUpCity)}?pickupDate=${q.pickUpDate}&pickupTime=10:00&dropoffDate=${q.dropOffDate}&dropoffTime=10:00&driverAge=${age}`,
    "discovercars",
    ids,
  );
  const links: AffiliateLink[] = [];
  // Localrent: local rental firms in the countries it serves; its city page asks for the dates.
  if (q.localrentPath) links.push({ provider: "localrent", kind: "car", ...withTracking(`https://www.localrent.com/${q.localrentPath}`, "localrent", ids) });
  links.push({ provider: "rentalcars", kind: "car", ...rentalcars }, { provider: "discovercars", kind: "car", ...discover });
  return earningFirst(links);
}

/** Airport transfer for the first city and an eSIM for each country, only where the partner has a page for it. */
export function arrivalLinks(q: ArrivalQuery, ids: AffiliateIds = {}): { transfers: AffiliateLink[]; esim: AffiliateLink[] } {
  const transfers: AffiliateLink[] = [];
  if (q.welcomePickupsPath) transfers.push({ provider: "welcomepickups", kind: "transfer", ...withTracking(`https://www.welcomepickups.com/${q.welcomePickupsPath}`, "welcomepickups", ids) });
  if (q.kiwitaxiPath) transfers.push({ provider: "kiwitaxi", kind: "transfer", ...withTracking(`https://kiwitaxi.com/${q.kiwitaxiPath}`, "kiwitaxi", ids) });
  // One Airalo link per trip: its page per country; a multi-country trip gets the first country's page.
  const esim: AffiliateLink[] = q.airaloPaths?.[0] ? [{ provider: "airalo", kind: "esim", ...withTracking(`https://www.airalo.com/${q.airaloPaths[0]}`, "airalo", ids) }] : [];
  return { transfers, esim };
}

/** Stable sort: links that carry a commission first, the rest keep their order. */
function earningFirst(links: AffiliateLink[]): AffiliateLink[] {
  return [...links.filter((l) => l.affiliate), ...links.filter((l) => !l.affiliate)];
}

export type EveningQuery = {
  city: string;
  countryCode: string;
  countryName?: string;
  date: string;
  style: "quiet" | "culture" | "nightlife" | "none";
};

/**
 * Where to look for evening plans on a given date: tours (affiliate-capable) for
 * every style, concert/event search for culture, club listings for nightlife.
 * Search links, not results: the sites decide what is on.
 */
export function eveningLinks(q: EveningQuery, ids: AffiliateIds = {}): AffiliateLink[] {
  if (q.style === "none") return [];
  const out: AffiliateLink[] = [];
  const tourQuery = compact(`${q.city} ${q.style === "nightlife" ? "night" : "evening"}`);
  const gyg = withTracking(
    `https://www.getyourguide.com/s/?q=${enc(tourQuery)}&date_from=${q.date}&date_to=${q.date}`,
    "getyourguide",
    ids,
    ids.getYourGuidePartnerId ? `partner_id=${enc(ids.getYourGuidePartnerId)}` : undefined,
  );
  out.push({ provider: "getyourguide", kind: "event", ...gyg });
  if (q.style !== "quiet") {
    const country = q.countryName ? slug(q.countryName) : q.countryCode.toLowerCase();
    out.push({ provider: "eventbrite", kind: "event", ...withTracking(`https://www.eventbrite.com/d/${country}--${slug(q.city)}/events/?start_date=${q.date}&end_date=${q.date}`, "eventbrite", ids) });
    out.push({ provider: "songkick", kind: "event", ...withTracking(`https://www.songkick.com/search?utf8=%E2%9C%93&type=upcoming&query=${enc(q.city)}`, "songkick", ids) });
  }
  if (q.style === "culture") {
    out.push({ provider: "ticketmaster", kind: "event", ...withTracking(`https://www.ticketmaster.com/search?q=${enc(q.city)}&startDate=${q.date}&endDate=${q.date}`, "ticketmaster", ids) });
  }
  if (q.style === "nightlife") {
    out.push({ provider: "residentadvisor", kind: "event", ...withTracking(`https://ra.co/events/${q.countryCode.toLowerCase()}/${slug(q.city)}?startDate=${q.date}&endDate=${q.date}`, "residentadvisor", ids) });
  }
  const viator = withTracking(`https://www.viator.com/searchResults/all?text=${enc(tourQuery)}`, "viator", ids, ids.viatorPid ? `pid=${enc(ids.viatorPid)}&mcid=42383&medium=link` : undefined);
  out.push({ provider: "viator", kind: "event", ...viator });
  return out;
}

/**
 * Read affiliate ids from the environment (server only; absent = plain links).
 * AFFILIATE_QUERY_<PROVIDER> holds a raw tracking query string for any provider,
 * e.g. AFFILIATE_QUERY_AGODA="cid=1234567".
 * AFFILIATE_WRAP_<PROVIDER> holds a network redirect template with a {url} slot,
 * e.g. AFFILIATE_WRAP_BOOKING="https://www.anrdoezrs.net/click-1234567-7654321?url={url}".
 */
export function affiliateIdsFromEnv(env: NodeJS.ProcessEnv = process.env): AffiliateIds {
  const query: Partial<Record<AffiliateProvider, string>> = {};
  const wrap: Partial<Record<AffiliateProvider, string>> = {};
  // The approved Travelpayouts programs are on by default; TRAVELPAYOUTS_LINKS=false turns them off.
  const tp = env.TRAVELPAYOUTS_LINKS !== "false";
  for (const p of affiliateProviders) {
    const v = env[`AFFILIATE_QUERY_${p.toUpperCase()}`];
    if (v) query[p] = v;
    const w = wrapTemplate(env[`AFFILIATE_WRAP_${p.toUpperCase()}`]) ?? (tp ? travelpayoutsTemplate(p) : undefined);
    if (w) wrap[p] = w;
  }
  return {
    bookingAid: env.AFFILIATE_BOOKING_AID || undefined,
    getYourGuidePartnerId: env.AFFILIATE_GETYOURGUIDE_PARTNER_ID || undefined,
    viatorPid: env.AFFILIATE_VIATOR_PID || undefined,
    tiqetsPartner: env.AFFILIATE_TIQETS_PARTNER || undefined,
    klookAid: env.AFFILIATE_KLOOK_AID || undefined,
    kiwiAffilId: env.AFFILIATE_KIWI_AFFILID || undefined,
    query,
    wrap,
  };
}
