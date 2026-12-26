import type { PlannerPlace } from "./itinerary";
import type { AvoidKind, TripPreferences } from "./types";

/**
 * "Places we don't want" (wishlist step): kinds of places (mosques, churches, museums ...) and
 * named places the traveller would rather skip. A hard filter like "already seen", except that a
 * place on the must-visit list always wins.
 *
 * Houses of worship share one category ("church") whatever the religion, so mosques, churches and
 * synagogues are told apart by their names in the languages the catalogue carries.
 */
const MOSQUE = /mosque|masjid|mesjid|camii?\b|mezquita|mosquée|moschee|moschea|mesquita|мечеть|モスク|清真寺|مسجد|جامع|מסגד/i;
const SYNAGOGUE = /synagog|sinagog|בית כנסת|בית הכנסת|кнесет|синагог|シナゴーグ|犹太会堂|كنيس/i;
const CHURCH =
  /church|cathedral|basilica|chapel|abbey|monastery|convent|kirche|dom\b|münster|kapelle|kloster|église|cathédrale|basilique|chapelle|abbaye|chiesa|duomo|cattedrale|iglesia|catedral|basílica|capilla|monasterio|igreja|sé\b|mosteiro|церковь|собор|храм|монастыр|教会|大聖堂|教堂|كنيسة|כנסי|קתדרל|בזיליק|מנזר/i;
const TEMPLE = /temple|wat\b|pagoda|stupa|shrine|jinja|-ji\b|templo|tempel|tempio|vihara|mandir|kovil|מקדש|פגודה|ואט /i;

function nameText(place: PlannerPlace): string {
  return Object.values(place.names).join(" | ");
}

/** Whether a place is one of the kinds the traveller asked to skip. */
export function isAvoidedKind(place: PlannerPlace, kind: AvoidKind): boolean {
  const c = place.category;
  const worship = c === "church" || c === "temple" || c === "shrine" || c === "landmark" || c === "monument";
  switch (kind) {
    case "mosques":
      return worship && MOSQUE.test(nameText(place));
    case "synagogues":
      return worship && (SYNAGOGUE.test(nameText(place)) || (c === "church" && place.tags.includes("jewish")));
    case "churches": {
      const names = nameText(place);
      if (MOSQUE.test(names) || SYNAGOGUE.test(names) || place.tags.includes("jewish")) return false;
      return c === "church" || (worship && CHURCH.test(names));
    }
    case "temples":
      return c === "temple" || c === "shrine" || (worship && TEMPLE.test(nameText(place)));
    case "museums":
      return c === "museum";
    case "galleries":
      return c === "gallery";
    case "palaces":
      return c === "palace" || c === "castle";
    case "markets":
      return c === "market";
    case "shopping":
      return c === "shopping";
    case "zoos":
      return c === "zoo" || c === "aquarium";
    case "theme_parks":
      return c === "theme_park";
    case "beaches":
      return c === "beach";
    case "hikes":
      return c === "nature" && place.tags.includes("adventure");
    case "nightlife":
      return c === "nightlife";
  }
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** A named place to skip: by catalogue id when picked from the list, else by name ("Louvre" skips "Louvre Museum"). */
export function isAvoidedPlace(place: PlannerPlace, prefs: Pick<TripPreferences, "avoid">): boolean {
  // Trips saved before this field existed may reach here unparsed.
  for (const a of prefs.avoid?.places ?? []) {
    if (a.placeId && a.placeId === place.id) return true;
    const wanted = norm(a.name);
    if (wanted.length < 3) continue;
    if (Object.values(place.names).some((n) => ` ${norm(n)} `.includes(` ${wanted} `))) return true;
  }
  return false;
}

export function isAvoided(place: PlannerPlace, prefs: Pick<TripPreferences, "avoid">): boolean {
  return (prefs.avoid?.kinds ?? []).some((k) => isAvoidedKind(place, k)) || isAvoidedPlace(place, prefs);
}
