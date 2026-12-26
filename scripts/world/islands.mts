/**
 * Thailand's islands and beach areas, written by hand (Tal, 2026-12-26: "these are the most popular
 * destinations and must be covered properly"). The OpenStreetMap catalogue alone gives an island a list
 * of beaches, most named only in Thai, and none of what people come for: the Full Moon Party beach is
 * one beach among forty, the waterfalls and the boat trips (Ang Thong, Phang Nga Bay, Phi Phi) are missing.
 *
 * Three kinds of entries, applied when the world file is loaded (src/lib/data/world.ts):
 *   boost  an OSM place found by its English name: Hebrew name, better English name, description, rank
 *   hide   OSM entries that are not a sight ("Beach 2", "View Point 1", a hotel tagged as a beach)
 *   add    places OSM does not have. Coordinates come from Nominatim (looked up once, cached in
 *          islands-geo.json and checked to fall inside the island's box; two set by hand there: the Phi Phi
 *          viewpoint at OSM's "Viewpoint 1", Mu Ko Lanta at the park's ticket office); boat trips sit at the
 *          island's base, since the boat or the pick-up leaves from there.
 *
 * Run: npx tsx scripts/world/islands.mts  -> data/curated/th.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { placeSeedSchema, type PlaceCategory, type PlaceSeed, type PlaceTag } from "../../src/lib/data/schemas";

type Text = { en: string; he: string };
type Boost = { city: string; match: string; en?: string; he: string; about?: Text; iconicity?: number; category?: PlaceCategory; tags?: PlaceTag[]; minutes?: number };
type Add = {
  city: string;
  id: string;
  name: Text;
  about: Text;
  category: PlaceCategory;
  tags: PlaceTag[];
  minutes: number;
  iconicity: number;
  /** Nominatim query; absent = a trip that leaves from the island's base. */
  q?: string;
  hours?: string;
  book?: boolean;
  price?: number;
  indoor?: boolean;
  /** The catalogue destination this trip goes to: dropped from a trip that sleeps there anyway. */
  tripTo?: string;
};

const UA = "TripZazu-curated-build/0.1 (https://tripzazu.vercel.app)";
/** A boat day: out after breakfast, back late afternoon. Seven hours of it counts as the day's activity, so it fits a day's budget. */
const BOAT_HOURS = "Mo-Su 08:00-17:30";

const boosts: Boost[] = [
  // Koh Phangan
  {
    city: "koh-phangan",
    match: "Haad Rin Nok",
    en: "Haad Rin Nok (Sunrise Beach)",
    he: "האד רין נוק, חוף מסיבת הירח המלא",
    iconicity: 0.97,
    tags: ["beaches", "nightlife", "iconic", "photography"],
    about: {
      en: "The beach of the Full Moon Party: once a month, on the night of the full moon, tens of thousands dance here until sunrise (dates change every month; check before you book). On other days it is a long, busy beach with bars along the sand.",
      he: "החוף של מסיבת הירח המלא: פעם בחודש, בלילה של הירח המלא, עשרות אלפים רוקדים כאן עד הזריחה (התאריך משתנה כל חודש, כדאי לבדוק לפני שמזמינים). בשאר הימים זה חוף ארוך והומה, עם ברים לאורך החול.",
    },
  },
  {
    city: "koh-phangan",
    match: "Hat Khuat (Bottle Beach)",
    en: "Bottle Beach (Haad Khuat)",
    he: "בוטל ביץ' (האד קואט)",
    iconicity: 0.9,
    about: {
      en: "A quiet bay in the north, cut off by hills: most people arrive by long-tail boat from Chaloklum. Soft sand, calm water, a few bungalows and nothing else.",
      he: "מפרץ שקט בצפון, מוקף גבעות. רוב המבקרים מגיעים בסירת זנב ארוך מצ'אלוקלום. חול רך, מים רגועים, כמה בונגלוס וזהו.",
    },
  },
  {
    city: "koh-phangan",
    match: "Ao Thong Nai Pan Noi",
    en: "Thong Nai Pan Noi",
    he: "תונג ניי פאן נוי",
    iconicity: 0.9,
    about: {
      en: "A crescent bay in the north-east, often called the island's prettiest: white sand, clear water and a small village of restaurants behind the beach.",
      he: "מפרץ בצורת סהר בצפון-מזרח, שרבים מחשיבים ליפה באי: חול לבן, מים צלולים וכפר קטן של מסעדות מאחורי החוף.",
    },
  },
  { city: "koh-phangan", match: "Ao Thong Nai Pan Yai", en: "Thong Nai Pan Yai", he: "תונג ניי פאן יאי", iconicity: 0.75 },
  {
    city: "koh-phangan",
    match: "Haad Salad",
    en: "Haad Salad",
    he: "האד סלאד",
    iconicity: 0.8,
    about: { en: "A sheltered bay in the north-west with good snorkelling off the reef.", he: "מפרץ מוגן בצפון-מערב, עם שנורקלינג טוב מול השונית." },
  },
  {
    city: "koh-phangan",
    match: "Zen Beach",
    he: "זן ביץ'",
    iconicity: 0.78,
    about: {
      en: "The rocky beach of Sri Thanu, the island's yoga and alternative corner: drum circles and a crowd at sunset.",
      he: "החוף הסלעי של סרי טאנו, הפינה של היוגה והאלטרנטיבה באי: מעגלי תופים והרבה אנשים בשקיעה.",
    },
  },
  { city: "koh-phangan", match: "Haad Yuan", he: "האד יואן", iconicity: 0.7 },
  { city: "koh-phangan", match: "Haad Yao (West)", en: "Haad Yao", he: "האד יאו", iconicity: 0.72 },
  { city: "koh-phangan", match: "Ao Sri Thanu", en: "Sri Thanu", he: "סרי טאנו", iconicity: 0.6 },
  {
    city: "koh-phangan",
    match: "Haad Mae Haad",
    en: "Mae Haad and Koh Ma",
    he: "מאה האד וקו מא",
    iconicity: 0.8,
    tags: ["beaches", "nature", "adventure", "photography"],
    about: {
      en: "A sandbar joins the beach to the islet of Koh Ma at low tide. The reef around it is a protected area and one of the best snorkelling spots on the island.",
      he: "לשון חול מחברת את החוף לאיון קו מא בשפל. השונית סביבו מוגנת, והיא מהמקומות הטובים באי לשנורקלינג.",
    },
  },
  {
    city: "koh-phangan",
    match: "Phantip Market",
    en: "Phantip Night Market (Thong Sala)",
    he: "שוק הלילה פנטיפ (תונג סאלה)",
    iconicity: 0.8,
    category: "market",
    tags: ["food", "local", "free"],
    about: { en: "The food market by the pier at Thong Sala: pad thai, grilled seafood, mango sticky rice and fruit shakes, cheap and open every evening.", he: "שוק האוכל ליד המזח בתונג סאלה: פאד תאי, פירות ים על הגריל, אורז דביק עם מנגו ושייקים, זול ופתוח כל ערב." },
  },
  { city: "koh-phangan", match: "Haad Son", he: "האד סון (החוף הסודי)", iconicity: 0.6 },
  { city: "koh-phangan", match: "Wat Chaloklum", he: "ואט צ'אלוקלום", iconicity: 0.5 },
  { city: "koh-phangan", match: "Phangan Elephant Sanctuary", he: "מקלט הפילים של קופנגן", iconicity: 0.55 },

  // Koh Samui
  {
    city: "koh-samui",
    match: "วัดพระใหญ่ Wat Phra Yai",
    en: "Big Buddha (Wat Phra Yai)",
    he: "הבודהה הגדול (ואט פרה יאי)",
    iconicity: 0.97,
    about: {
      en: "A 12-metre golden Buddha on a small island joined to the north-east coast by a causeway. Shoulders and knees covered to go up the steps.",
      he: "פסל בודהה מוזהב בגובה 12 מטר, על אי קטן שמחובר בגשר יבשתי לחוף הצפון-מזרחי. כדי לעלות במדרגות צריך כתפיים וברכיים מכוסות.",
    },
  },
  { city: "koh-samui", match: "Wat Plai Laem", he: "ואט פלאי לאם", iconicity: 0.88, about: { en: "A temple on a lake near the Big Buddha, with an 18-armed white statue of Guanyin. Free, and lovely at sunset.", he: "מקדש על אגם ליד הבודהה הגדול, עם פסל לבן של גואניין בעל 18 זרועות. הכניסה חינם, ויפה במיוחד בשקיעה." } },
  { city: "koh-samui", match: "Wat Khunaram", he: "ואט קונאראם (הנזיר החנוט)", iconicity: 0.72 },
  { city: "koh-samui", match: "Chaweng Yai Beach", en: "Chaweng Beach", he: "חוף צ'אוונג", iconicity: 0.95, tags: ["beaches", "nightlife", "iconic", "free"], about: { en: "Samui's main beach: a long stretch of white sand, the busiest strip of hotels, bars and restaurants, and the nightlife behind it.", he: "החוף המרכזי של קוסמוי: רצועה ארוכה של חול לבן, הריכוז הגדול של מלונות, ברים ומסעדות, וחיי הלילה מאחוריו." } },
  { city: "koh-samui", match: "Lamai Beach", he: "חוף למאי", iconicity: 0.88 },
  { city: "koh-samui", match: "Haad Bophut", en: "Bophut Beach", he: "חוף בופוט", iconicity: 0.7 },
  { city: "koh-samui", match: "Choeng Mon Beach", he: "חוף צ'ואנג מון", iconicity: 0.75 },
  { city: "koh-samui", match: "Silver Beach", he: "סילבר ביץ'", iconicity: 0.72 },
  { city: "koh-samui", match: "Mae Nam Beach", he: "חוף מאה נאם", iconicity: 0.6 },
  { city: "koh-samui", match: "Coral Cove Beach", he: "קורל קוב", iconicity: 0.55 },
  { city: "koh-samui", match: "Wat Sila Ngu", he: "ואט סילה נגו", iconicity: 0.45 },
  { city: "koh-samui", match: "Pra Putta Teepangkorn (Big Budda)", en: "Phra Phutta Teepangkorn", he: "פסל הבודהה טיפנגקורן", iconicity: 0.55 },

  // Koh Tao
  { city: "koh-tao", match: "Haad Sairee", en: "Sairee Beach", he: "חוף סאירי", iconicity: 0.95, about: { en: "The island's long main beach, lined with dive schools, cafés and bars, with the sunset over the water.", he: "החוף הראשי והארוך של האי, מלא בבתי ספר לצלילה, בתי קפה וברים, עם שקיעה מעל המים." } },
  { city: "koh-tao", match: "Ao Tanote Beach", en: "Tanote Bay", he: "מפרץ טנוטה", iconicity: 0.82, tags: ["beaches", "nature", "adventure", "free"] },
  { city: "koh-tao", match: "Freedom Beach", he: "פרידום ביץ'", iconicity: 0.72 },
  { city: "koh-tao", match: "Ao Leuk", he: "או לואק", iconicity: 0.72 },
  { city: "koh-tao", match: "Ao Muang (mango bay)", en: "Mango Bay", he: "מנגו ביי", iconicity: 0.65 },
  { city: "koh-tao", match: "John-Suwan Mountain Viewpoint (view on ao Chalok and ao thian beach)", en: "John-Suwan Viewpoint", he: "תצפית ג'ון סואן", iconicity: 0.85, about: { en: "A short, steep climb above Chalok Bay to rocks that look over the southern bays. Go in the morning or at sunset, with shoes that grip.", he: "טיפוס קצר ותלול מעל מפרץ צ'אלוק, עד סלעים שמשקיפים על המפרצים בדרום. כדאי בבוקר או בשקיעה, עם נעליים שאוחזות." } },
  { city: "koh-tao", match: "Sairee Viewpoint", he: "תצפית סאירי", iconicity: 0.5 },

  // Koh Phi Phi
  {
    city: "koh-phi-phi",
    match: "Maya Bay",
    he: "מפרץ מאיה",
    iconicity: 0.97,
    category: "nature",
    minutes: 180,
    tags: ["beaches", "nature", "iconic", "photography"],
    about: {
      en: "The bay of the film The Beach, on Phi Phi Leh, reached by boat from Tonsai. Swimming is not allowed and boats land at the back of the island; it closes for the recovery of the reef every year in August and September.",
      he: "המפרץ מהסרט 'החוף', באי פי פי לה, מגיעים בסירה מטונסאי. אסור לשחות, והסירות עוגנות בצד האחורי של האי. בכל שנה הוא נסגר באוגוסט ובספטמבר לשיקום השונית.",
    },
  },
  { city: "koh-phi-phi", match: "Loh Dalum Beach", en: "Loh Dalum Bay", he: "מפרץ לו דלום", iconicity: 0.85, tags: ["beaches", "nightlife", "free"], about: { en: "The shallow bay behind Tonsai village: calm by day, the island's beach bars and fire shows at night.", he: "המפרץ הרדוד מאחורי כפר טונסאי: רגוע ביום, ובלילה ברי החוף ומופעי האש של האי." } },
  { city: "koh-phi-phi", match: "Long Beach", he: "לונג ביץ'", iconicity: 0.75 },
  { city: "koh-phi-phi", match: "Ton Sai Beach", en: "Tonsai Beach", he: "חוף טונסאי", iconicity: 0.65 },
  { city: "koh-phi-phi", match: "Monkey Beach", he: "מאנקי ביץ'", iconicity: 0.6 },

  // Krabi
  { city: "krabi", match: "Ao Rai Le", en: "Railay Beach", he: "ריילי ביץ'", iconicity: 0.97, tags: ["beaches", "nature", "adventure", "iconic", "photography"], about: { en: "A peninsula cut off by limestone cliffs, reached only by long-tail boat from Ao Nang (10 minutes). Railay West has the sunset; the cliffs are a world rock-climbing spot.", he: "חצי אי מוקף צוקי גיר, מגיעים אליו רק בסירת זנב ארוך מאו נאנג (10 דקות). בריילי המערבי יש את השקיעה, והצוקים הם אתר טיפוס מהמפורסמים בעולם." } },
  { city: "krabi", match: "Ao Phra Nang", en: "Phra Nang Cave Beach", he: "חוף פרה נאנג ומערת הנסיכה", iconicity: 0.92, about: { en: "A short walk from Railay along the cliff: a beach under overhanging rock, the Princess Cave shrine and long-tails selling food from the boats.", he: "הליכה קצרה מריילי לאורך הצוק: חוף מתחת לסלע תלוי, מקדש מערת הנסיכה וסירות זנב ארוך שמוכרות אוכל מהסירה." } },
  { city: "krabi", match: "Ao Nang Beach", he: "חוף או נאנג", iconicity: 0.85 },
  { city: "krabi", match: "Ton Sai Beach", he: "טונסאי (חוף המטפסים)", iconicity: 0.62 },
  { city: "krabi", match: "Noppharat Thara Beach", he: "חוף נופרט טרה", iconicity: 0.6 },
  { city: "krabi", match: "Klong Muang Beach", he: "חוף קלונג מואנג", iconicity: 0.5 },
  { city: "krabi", match: "Raile Tawan Ok Beach", en: "Railay East", he: "ריילי המזרחי", iconicity: 0.5 },
  { city: "krabi", match: "Krabi Elephant Shelter", he: "מקלט הפילים של קראבי", iconicity: 0.5 },

  // Phuket
  { city: "phuket", match: "Patong Beach", he: "חוף פטונג", iconicity: 0.95 },
  { city: "phuket", match: "Phuket Big Buddha", he: "הבודהה הגדול של פוקט", iconicity: 0.97, about: { en: "A 45-metre white marble Buddha on the Nakkerd hills between Chalong and Kata, with views over the south of the island. Shoulders and knees covered.", he: "פסל בודהה משיש לבן בגובה 45 מטר על גבעות נקרד, בין צ'אלונג לקאטה, עם נוף על דרום האי. כתפיים וברכיים מכוסות." } },
  { city: "phuket", match: "Kata Beach", he: "חוף קאטה", iconicity: 0.9 },
  { city: "phuket", match: "Karon Beach", he: "חוף קארון", iconicity: 0.88 },
  { city: "phuket", match: "Wat Chalong", he: "ואט צ'אלונג", iconicity: 0.9 },
  { city: "phuket", match: "Sunset viewpoint from Phromthep Cape", en: "Promthep Cape", he: "כף פרומתפ (שקיעה)", iconicity: 0.93, about: { en: "The southern tip of the island and its most famous sunset. Come early: the viewpoint fills up an hour before.", he: "הקצה הדרומי של האי והשקיעה המפורסמת שלו. כדאי להגיע מוקדם: התצפית מתמלאת שעה לפני." } },
  { city: "phuket", match: "Phuket Old Town", he: "העיר העתיקה של פוקט", iconicity: 0.92, about: { en: "Sino-Portuguese shophouses in pastel colours on Thalang and Dibuk roads, cafés and street art. The Sunday walking street market is on Thalang Road.", he: "בתי חנות סינו-פורטוגזיים בצבעי פסטל ברחובות תלאנג ודיבוק, בתי קפה ואמנות רחוב. שוק רחוב המדרחוב של יום ראשון ברחוב תלאנג." } },
  { city: "phuket", match: "Kata Noi Beach", he: "חוף קאטה נוי", iconicity: 0.7 },
  { city: "phuket", match: "Nai Harn Beach", he: "חוף ניי הארן", iconicity: 0.8 },
  { city: "phuket", match: "Freedom Beach", he: "פרידום ביץ'", iconicity: 0.75 },
  { city: "phuket", match: "Karon View Point", en: "Karon Viewpoint", he: "תצפית שלושת המפרצים (קארון)", iconicity: 0.8 },
  { city: "phuket", match: "Bang Thao Beach", he: "חוף באנג טאו", iconicity: 0.6 },
  { city: "phuket", match: "Surin Beach", he: "חוף סורין", iconicity: 0.6 },
  { city: "phuket", match: "Rawai Beach", he: "חוף ראוואי", iconicity: 0.5 },
  { city: "phuket", match: "Banzaan Fresh Market (Night)", en: "Banzaan Market", he: "שוק בנזאן", iconicity: 0.55 },
  { city: "phuket", match: "Phuket Elephant Sanctuary", he: "מקלט הפילים של פוקט", iconicity: 0.8, about: { en: "A sanctuary for elephants retired from logging and trekking camps: no riding, no bathing with them; visitors watch and feed. Book ahead; the visit includes transfer.", he: "מקלט לפילים שפרשו ממחנות כריתה ורכיבה: בלי רכיבה ובלי רחצה איתם, המבקרים צופים ומאכילים. מזמינים מראש, וההסעה כלולה." } },
  { city: "phuket", match: "Gibbon Rehabilitation Project", he: "פרויקט שיקום הגיבונים", iconicity: 0.55 },

  // Koh Lanta
  { city: "koh-lanta", match: "Phra Ae Beach (Long Beach)", en: "Long Beach (Phra Ae)", he: "לונג ביץ' (פרה אה)", iconicity: 0.9 },
  { city: "koh-lanta", match: "Klong Dao Beach", he: "חוף קלונג דאו", iconicity: 0.8 },
  { city: "koh-lanta", match: "Klong Nin beach", en: "Klong Nin Beach", he: "חוף קלונג נין", iconicity: 0.75 },
  { city: "koh-lanta", match: "Ba Kan Tiang Beach", en: "Kantiang Bay", he: "מפרץ קנטיאנג", iconicity: 0.8 },
  { city: "koh-lanta", match: "Nui Bay Beach", he: "מפרץ נוי", iconicity: 0.55 },

  // Koh Chang
  { city: "koh-chang", match: "White Sand Beach", he: "וייט סנד ביץ'", iconicity: 0.9 },
  { city: "koh-chang", match: "Klong Prao Beach", he: "חוף קלונג פראו", iconicity: 0.8 },
  { city: "koh-chang", match: "Kai Bae Beach", he: "חוף קאי באה", iconicity: 0.75 },
  { city: "koh-chang", match: "Bailan Beach", he: "חוף ביילאן", iconicity: 0.55 },
  { city: "koh-chang", match: "Klong Prao Night Market", he: "שוק הלילה של קלונג פראו", iconicity: 0.5 },

  // Bangkok: the three temples of the old royal quarter are one area; as icons they get a full day there.
  { city: "bangkok", match: "Wat Phra Chettuphon Wimon Mangkhalaram Ratchaworamahawihan", en: "Wat Pho", he: "ואט פו (מקדש הבודהה השוכב)", iconicity: 0.97 },
  { city: "bangkok", match: "Yaowarat Road", en: "Chinatown (Yaowarat Road)", he: "צ'יינה טאון (רחוב יאווראט)", iconicity: 0.85 },
  { city: "bangkok", match: "Wat Arun", he: "ואט ארון (מקדש השחר)", iconicity: 0.97 },
  { city: "bangkok", match: "Grand Palace", he: "הארמון המלכותי", iconicity: 0.98 },
  { city: "bangkok", match: "Wat Phra Kaew", he: "ואט פרה קאו (מקדש בודהה האמרלד)", iconicity: 0.97 },

  // Chiang Mai (thin in OSM: the temples are there, the rest is written here)
  { city: "chiang-mai", match: "Wat Phrathat Doi Suthep Racha Worawihan", en: "Wat Phra That Doi Suthep", he: "ואט פרה טאט דוי סותפ", iconicity: 0.97, about: { en: "The golden temple on Doi Suthep above the city, up 306 steps (or a lift), with the view over Chiang Mai. Songthaews leave from the zoo; mornings are quieter.", he: "המקדש המוזהב על הר דוי סותפ מעל העיר, 306 מדרגות למעלה (או מעלית), עם נוף על צ'יאנג מאי. טנדרי סונגתאו יוצאים מגן החיות, ובבוקר שקט יותר." } },
  { city: "chiang-mai", match: "Wat Chedi Luang", he: "ואט צ'די לואנג", iconicity: 0.92 },
  { city: "chiang-mai", match: "Wat Phra Singh", he: "ואט פרה סינג", iconicity: 0.9 },
  { city: "chiang-mai", match: "Chiang Mai Night Bazaar", he: "שוק הלילה של צ'יאנג מאי", iconicity: 0.85 },
  { city: "chiang-mai", match: "Wat Suan Dok", he: "ואט סואן דוק", iconicity: 0.7 },
  { city: "chiang-mai", match: "Wat Jed Yod", he: "ואט ג'ד יוד", iconicity: 0.6 },
];

const hide: { city: string; match: string }[] = [
  { city: "koh-phi-phi", match: "Beach 2" },
  { city: "koh-phi-phi", match: "Viewpoint 1" },
  { city: "koh-phi-phi", match: "Viewpoint 3" },
  { city: "krabi", match: "Closed view by trees" },
  { city: "krabi", match: "View Point 1" },
  { city: "krabi", match: "Beach Poda Ao Nang" },
  { city: "phuket", match: "Phromthep Cape" },
  { city: "phuket", match: "Phuket Elephant Sanctuary office" },
  { city: "phuket", match: "Surfing" },
  { city: "koh-lanta", match: "Secret beach, parking upstairs by road" },
  { city: "koh-lanta", match: "Khlong Khong Beach" },
  { city: "koh-chang", match: "Coral Cove Beachfront Villa And Spa Hotel Managed" },
  { city: "koh-chang", match: "Coral Reef" },
  { city: "koh-phangan", match: "Haad Son Beach Koh Phangan" },
  { city: "koh-phangan", match: "Haad Than Sadet" },
  { city: "koh-phangan", match: "Treehouse bar & restaurant" },
  { city: "koh-phangan", match: "Phangan Safari" },
  { city: "krabi", match: "Krabi Coastal Aquaculture Research And Development Center" },
  { city: "koh-samui", match: "Mountain hut" },
  { city: "chiang-mai", match: "chi" },
];

const adds: Add[] = [
  // Koh Phangan
  { city: "koh-phangan", id: "than-sadet-waterfall", q: "Than Sadet Waterfall", category: "nature", tags: ["nature", "adventure", "free", "walking"], minutes: 90, iconicity: 0.8, name: { en: "Than Sadet Waterfall", he: "מפל טאן סאדט" }, about: { en: "A chain of rock pools in the national park on the east coast, where King Rama V carved his initials. Best after the rains; the trail ends at Than Sadet beach.", he: "שרשרת בריכות סלע בפארק הלאומי בחוף המזרחי, שבהן המלך ראמה החמישי חרט את ראשי התיבות שלו. הכי יפה אחרי הגשמים, והשביל נגמר בחוף טאן סאדט." } },
  { city: "koh-phangan", id: "phaeng-waterfall", q: "Phaeng Waterfall", category: "nature", tags: ["nature", "adventure", "views", "walking"], minutes: 120, iconicity: 0.85, name: { en: "Phaeng Waterfall and Domsila Viewpoint", he: "מפל פאנג ותצפית דומסילה" }, about: { en: "A jungle waterfall in the middle of the island, and a 30-minute climb above it to Domsila viewpoint over the west coast. Shoes, water, and a little effort.", he: "מפל בג'ונגל באמצע האי, ומעליו טיפוס של חצי שעה לתצפית דומסילה מעל החוף המערבי. נעליים, מים וקצת מאמץ." } },
  { city: "koh-phangan", id: "wat-khao-tham", q: "Wat Khao Tham", category: "temple", tags: ["religion", "views", "local"], minutes: 45, iconicity: 0.6, name: { en: "Wat Khao Tham", he: "ואט קאו תאם" }, about: { en: "A hilltop forest temple and meditation centre above Ban Tai, with a view over the south coast. Quiet, modest dress.", he: "מקדש יער ומרכז מדיטציה על גבעה מעל באן טאי, עם נוף על החוף הדרומי. שקט, ובלבוש צנוע." } },
  { city: "koh-phangan", id: "ang-thong-boat-trip", category: "day_trip", tags: ["nature", "beaches", "adventure", "photography", "iconic"], minutes: 420, iconicity: 0.92, hours: BOAT_HOURS, book: true, price: 3, name: { en: "Ang Thong Marine Park boat trip", he: "שייט לפארק הימי אנג תונג" }, about: { en: "A day on a boat among the 42 limestone islands of Ang Thong: kayaking, snorkelling and the climb to the viewpoint over the Emerald Lake on Koh Mae Ko. Pick-up from the hotel; the park closes for a few weeks in November and December most years.", he: "יום בסירה בין 42 איי הגיר של אנג תונג: קיאקים, שנורקלינג והטיפוס לתצפית מעל האגם האמרלד באי קו מאה קו. איסוף מהמלון, ורוב השנים הפארק נסגר לכמה שבועות בנובמבר-דצמבר." } },

  // Koh Samui
  { city: "koh-samui", id: "hin-ta-hin-yai", q: "Hin Ta Hin Yai", category: "landmark", tags: ["nature", "photography", "free", "iconic"], minutes: 30, iconicity: 0.85, name: { en: "Hin Ta and Hin Yai (Grandfather and Grandmother Rocks)", he: "סלעי הסבא והסבתא (הין טא והין יאי)" }, about: { en: "Two rock formations at the south end of Lamai Beach, famous for their shapes and the legend behind them. A short stop, with snack stalls on the way.", he: "שני תצורות סלע בקצה הדרומי של חוף למאי, שמפורסמות בצורתן ובאגדה עליהן. עצירה קצרה, עם דוכני אוכל בדרך." } },
  { city: "koh-samui", id: "na-muang-waterfall", q: "Na Muang Waterfall", category: "nature", tags: ["nature", "adventure", "free", "kids"], minutes: 90, iconicity: 0.8, name: { en: "Na Muang Waterfall", he: "מפל נה מואנג" }, about: { en: "Two waterfalls in the south of the island: the lower one by the road with a pool for a swim, the higher one a 30-minute walk up.", he: "שני מפלים בדרום האי: התחתון ליד הכביש, עם בריכה לשחייה, והעליון במרחק חצי שעה הליכה למעלה." } },
  { city: "koh-samui", id: "fishermans-village", q: "Fisherman's Village, Bo Phut", category: "neighborhood", tags: ["food", "shopping", "nightlife", "local", "walking"], minutes: 120, iconicity: 0.88, name: { en: "Fisherman's Village, Bophut", he: "כפר הדייגים בבופוט" }, about: { en: "Old Chinese wooden houses turned into restaurants and boutiques on the Bophut seafront. The Friday night walking street is the island's best market.", he: "בתי עץ סיניים ישנים שהפכו למסעדות ובוטיקים על חוף בופוט. מדרחוב יום שישי בערב הוא השוק הכי טוב באי." } },
  { city: "koh-samui", id: "secret-buddha-garden", q: "Secret Buddha Garden", category: "garden", tags: ["nature", "views", "photography", "hidden"], minutes: 60, iconicity: 0.65, name: { en: "Secret Buddha Garden", he: "הגן הסודי של בודהה" }, about: { en: "A garden of statues in the hills at the centre of the island, made by a local farmer. The road up is steep: a 4x4 tour or a careful scooter ride.", he: "גן פסלים בהרים שבמרכז האי, שבנה חקלאי מקומי. הדרך למעלה תלולה: סיור ג'יפים או נסיעה זהירה בקטנוע." } },
  { city: "koh-samui", id: "ang-thong-boat-trip", category: "day_trip", tags: ["nature", "beaches", "adventure", "photography", "iconic"], minutes: 420, iconicity: 0.92, hours: BOAT_HOURS, book: true, price: 3, name: { en: "Ang Thong Marine Park boat trip", he: "שייט לפארק הימי אנג תונג" }, about: { en: "A day on a boat among the 42 limestone islands of Ang Thong: kayaking, snorkelling and the climb to the viewpoint over the Emerald Lake. Pick-up from the hotel; the park closes for a few weeks in November and December most years.", he: "יום בסירה בין 42 איי הגיר של אנג תונג: קיאקים, שנורקלינג והטיפוס לתצפית מעל האגם האמרלד. איסוף מהמלון, ורוב השנים הפארק נסגר לכמה שבועות בנובמבר-דצמבר." } },

  // Koh Tao
  { city: "koh-tao", id: "koh-nang-yuan", q: "Ko Nang Yuan", category: "nature", tags: ["beaches", "nature", "adventure", "photography", "iconic"], minutes: 240, iconicity: 0.97, price: 2, name: { en: "Koh Nang Yuan", he: "קו נאנג יואן" }, about: { en: "Three islets joined by sandbars, 15 minutes by boat taxi from Sairee: the climb to the viewpoint and some of the best snorkelling in the Gulf. There is an entrance fee and plastic bottles are not allowed.", he: "שלושה איונים שמחוברים בלשונות חול, רבע שעה במונית ים מסאירי: טיפוס לתצפית ומהשנורקלינג הטוב במפרץ. יש דמי כניסה, ואסור להכניס בקבוקי פלסטיק." } },
  { city: "koh-tao", id: "dive-snorkel-trip", category: "day_trip", tags: ["adventure", "nature", "beaches"], minutes: 360, iconicity: 0.85, hours: "Mo-Su 07:00-15:00", book: true, price: 3, name: { en: "Diving or snorkelling boat trip", he: "שייט צלילה או שנורקלינג" }, about: { en: "Koh Tao is where much of the world learns to dive: a two-dive morning on the reefs (Chumphon Pinnacle, Shark Island), or a snorkelling round of the bays. Book with a school on Sairee or Chalok.", he: "קו טאו הוא המקום שבו חלק גדול מהעולם לומד לצלול: בוקר של שתי צלילות בשוניות (צ'ומפון פינקל, שארק איילנד), או סיבוב שנורקלינג במפרצים. מזמינים בבית ספר בסאירי או בצ'אלוק." } },

  // Koh Phi Phi
  { city: "koh-phi-phi", id: "phi-phi-viewpoint", q: "Phi Phi Viewpoint", category: "viewpoint", tags: ["views", "photography", "iconic", "walking"], minutes: 75, iconicity: 0.92, price: 1, name: { en: "Phi Phi Viewpoint", he: "תצפית פי פי" }, about: { en: "The view of the two bays of Phi Phi Don from above, a 20-30 minute climb on steps from Tonsai village. Small entrance fee; sunrise and sunset are the times.", he: "הנוף על שני המפרצים של פי פי דון מלמעלה, טיפוס של 20-30 דקות במדרגות מכפר טונסאי. דמי כניסה קטנים, והזמנים הם הזריחה והשקיעה." } },
  { city: "koh-phi-phi", id: "bamboo-island-trip", category: "day_trip", tags: ["beaches", "nature", "adventure"], minutes: 300, iconicity: 0.8, hours: BOAT_HOURS, book: true, price: 2, name: { en: "Long-tail trip to Bamboo Island", he: "סירת זנב ארוך לאי במבו" }, about: { en: "A half day by long-tail boat to Bamboo Island's white beach and the snorkelling off Mosquito Island, usually with a stop at Monkey Beach. Boats leave from Tonsai pier.", he: "חצי יום בסירת זנב ארוך לחוף הלבן של אי במבו ולשנורקלינג מול אי היתושים, ובדרך כלל עם עצירה במאנקי ביץ'. הסירות יוצאות ממזח טונסאי." } },

  // Krabi
  { city: "krabi", id: "tiger-cave-temple", q: "Wat Tham Suea", category: "temple", tags: ["religion", "views", "adventure", "iconic"], minutes: 150, iconicity: 0.9, name: { en: "Tiger Cave Temple (Wat Tham Suea)", he: "מקדש מערת הנמר (ואט תאם סואה)" }, about: { en: "1,260 steep steps to a golden Buddha on the top of a limestone peak, with a view over Krabi's karst landscape. Start early, before the heat; modest dress.", he: "1,260 מדרגות תלולות עד פסל בודהה מוזהב בראש פסגת גיר, עם נוף על נוף הקארסט של קראבי. כדאי להתחיל מוקדם, לפני החום, ובלבוש צנוע." } },
  { city: "krabi", id: "four-islands-trip", category: "day_trip", tags: ["beaches", "nature", "adventure", "photography", "iconic"], minutes: 420, iconicity: 0.9, hours: BOAT_HOURS, book: true, price: 2, name: { en: "Four Islands boat trip", he: "שייט ארבעת האיים" }, about: { en: "The classic day out of Ao Nang: Koh Poda, Chicken Island, the sandbar of Koh Tub that you can walk at low tide, and Phra Nang beach, with snorkelling on the way.", he: "היציאה הקלאסית מאו נאנג: קו פודה, אי התרנגולת, לשון החול של קו טאפ שאפשר ללכת עליה בשפל, וחוף פרה נאנג, עם שנורקלינג בדרך." } },
  { city: "krabi", id: "hong-islands-trip", category: "day_trip", tags: ["nature", "beaches", "adventure"], minutes: 420, iconicity: 0.75, hours: BOAT_HOURS, book: true, price: 3, name: { en: "Hong Islands boat trip", he: "שייט לאיי הונג" }, about: { en: "A lagoon inside a ring of cliffs, kayaking and quiet beaches in the national park north of Ao Nang.", he: "לגונה בתוך טבעת של צוקים, קיאקים וחופים שקטים בפארק הלאומי שמצפון לאו נאנג." } },
  { city: "krabi", id: "emerald-pool-trip", category: "day_trip", tags: ["nature", "adventure", "kids"], minutes: 420, iconicity: 0.7, hours: BOAT_HOURS, book: true, price: 2, name: { en: "Emerald Pool and the hot springs", he: "הבריכה האמרלד והמעיינות החמים" }, about: { en: "A day inland, an hour by road: the turquoise Emerald Pool in the forest of Khao Phra Bang Khram, the warm stream of the Klong Thom hot springs, often with the Tiger Cave Temple on the way.", he: "יום בפנים הארץ, שעה נסיעה: הבריכה הטורקיז ביער של קאו פרה באנג קראם, הנחל החם של המעיינות בקלונג תום, ולעתים קרובות עם מקדש מערת הנמר בדרך." } },

  // Phuket
  { city: "phuket", id: "bangla-road", q: "Bangla Road", category: "nightlife", tags: ["nightlife", "city", "iconic"], minutes: 120, iconicity: 0.88, name: { en: "Bangla Road, Patong", he: "רחוב בנגלה, פטונג" }, about: { en: "Patong's nightlife street, closed to traffic from the evening: bars, clubs and loud music until late. Lively, crowded, not for everyone.", he: "רחוב חיי הלילה של פטונג, שנסגר לתנועה מהערב: ברים, מועדונים ומוזיקה רועשת עד מאוחר. סוער וצפוף, לא לכולם." } },
  { city: "phuket", id: "phang-nga-bay-trip", category: "day_trip", tags: ["nature", "photography", "adventure", "iconic"], minutes: 420, iconicity: 0.93, hours: BOAT_HOURS, book: true, price: 3, name: { en: "Phang Nga Bay boat trip (James Bond Island)", he: "שייט במפרץ פאנג נגה (אי ג'יימס בונד)" }, about: { en: "Limestone towers rising out of a green bay: sea-canoeing through the caves, the pillar of Khao Tapu from the James Bond film, and the stilt village of Koh Panyee. Pick-up from the hotel.", he: "מגדלי גיר שעולים מתוך מפרץ ירוק: שייט בקאנו בתוך המערות, עמוד הסלע קאו טאפו מסרט ג'יימס בונד, וכפר הדייגים על כלונסאות בקו פאניי. איסוף מהמלון." } },
  { city: "phuket", id: "phi-phi-day-trip", tripTo: "koh-phi-phi", category: "day_trip", tags: ["beaches", "nature", "adventure", "photography"], minutes: 420, iconicity: 0.88, hours: "Mo-Su 07:30-18:00", book: true, price: 3, name: { en: "Phi Phi islands day trip by speedboat", he: "יום באיי פי פי בסירה מהירה" }, about: { en: "A long day by speedboat: Maya Bay, Pileh Lagoon, snorkelling and lunch on Phi Phi Don, often with Khai or Bamboo Island. Rough in the monsoon (May to October).", he: "יום ארוך בסירה מהירה: מפרץ מאיה, לגונת פילה, שנורקלינג וארוחת צהריים בפי פי דון, ולעתים קרובות גם קו קאי או אי במבו. הים סוער בעונת המונסון (מאי עד אוקטובר)." } },

  // Koh Lanta
  { city: "koh-lanta", id: "lanta-old-town", q: "Lanta Old Town", category: "neighborhood", tags: ["history", "local", "food", "walking"], minutes: 90, iconicity: 0.85, name: { en: "Lanta Old Town", he: "העיר העתיקה של לנטה" }, about: { en: "A fishing village of wooden houses on stilts on the east coast, with seafood restaurants over the water and a slower pace than the beaches.", he: "כפר דייגים של בתי עץ על כלונסאות בחוף המזרחי, עם מסעדות פירות ים מעל המים וקצב איטי יותר מבחופים." } },
  { city: "koh-lanta", id: "mu-ko-lanta-national-park", q: "Mu Ko Lanta National Park", category: "nature", tags: ["nature", "views", "walking", "photography"], minutes: 150, iconicity: 0.85, price: 1, name: { en: "Mu Ko Lanta National Park and the lighthouse", he: "הפארק הלאומי מו קו לנטה והמגדלור" }, about: { en: "The southern tip of the island: a white lighthouse on a headland between two beaches, a short jungle trail and monkeys (keep food in the bag).", he: "הקצה הדרומי של האי: מגדלור לבן על לשון יבשה בין שני חופים, שביל ג'ונגל קצר וקופים (לשמור את האוכל בתיק)." } },
  { city: "koh-lanta", id: "four-islands-snorkel-trip", category: "day_trip", tags: ["beaches", "nature", "adventure", "iconic"], minutes: 420, iconicity: 0.85, hours: BOAT_HOURS, book: true, price: 2, name: { en: "Four Islands snorkelling trip (Emerald Cave)", he: "שייט שנורקלינג לארבעת האיים (מערת האמרלד)" }, about: { en: "Koh Mook's Emerald Cave, swum through in the dark to a hidden beach, then Koh Kradan, Koh Cheuk and Koh Ngai. Pick-up from the hotel; Koh Rok is the other famous trip.", he: "מערת האמרלד בקו מוק, ששוחים בה בחושך עד חוף נסתר, ואחר כך קו קרדן, קו צ'ואק וקו נגאי. איסוף מהמלון, וקו רוק הוא השייט המפורסם השני." } },

  // Koh Chang
  { city: "koh-chang", id: "klong-plu-waterfall", q: "Khlong Phlu Waterfall", category: "nature", tags: ["nature", "adventure", "kids"], minutes: 120, iconicity: 0.85, price: 1, name: { en: "Klong Plu Waterfall", he: "מפל קלונג פלו" }, about: { en: "The island's best-known waterfall, a 15-minute jungle walk from the road, with a deep pool to swim in. National-park fee.", he: "המפל המוכר באי, רבע שעה הליכה בג'ונגל מהכביש, עם בריכה עמוקה לשחייה. דמי כניסה לפארק הלאומי." } },
  { city: "koh-chang", id: "bang-bao", q: "Bang Bao", category: "neighborhood", tags: ["local", "food", "shopping", "photography"], minutes: 90, iconicity: 0.85, name: { en: "Bang Bao fishing village", he: "כפר הדייגים באנג באו" }, about: { en: "A pier village on stilts in the south: seafood restaurants, small shops and the boats out to the southern islands.", he: "כפר מזח על כלונסאות בדרום: מסעדות פירות ים, חנויות קטנות והסירות לאיים הדרומיים." } },
  { city: "koh-chang", id: "lonely-beach", q: "Lonely Beach", category: "beach", tags: ["beaches", "nightlife", "free"], minutes: 120, iconicity: 0.78, name: { en: "Lonely Beach", he: "לונלי ביץ'" }, about: { en: "The backpackers' beach on the west coast: cheap bungalows, bars on the sand and parties at night.", he: "חוף התרמילאים בחוף המערבי: בונגלוס זולים, ברים על החול ומסיבות בלילה." } },
  { city: "koh-chang", id: "four-islands-trip", category: "day_trip", tags: ["beaches", "nature", "adventure"], minutes: 420, iconicity: 0.85, hours: BOAT_HOURS, book: true, price: 2, name: { en: "Snorkelling trip to the southern islands", he: "שייט שנורקלינג לאיים הדרומיים" }, about: { en: "A boat day from Bang Bao to the reefs of Koh Rang marine park and the small islands south of Koh Chang (Koh Wai, Koh Kham).", he: "יום בסירה מבאנג באו לשוניות של הפארק הימי קו ראנג ולאיים הקטנים מדרום לקו צ'אנג (קו וואי, קו קאם)." } },

  // Bangkok (not an island, but its biggest market is missing from OSM's attraction tags)
  { city: "bangkok", id: "chatuchak-weekend-market", q: "Chatuchak Weekend Market", category: "market", tags: ["shopping", "food", "local", "iconic"], minutes: 150, iconicity: 0.9, hours: "Sa-Su 09:00-18:00", name: { en: "Chatuchak Weekend Market", he: "שוק סוף השבוע צ'אטוצ'אק" }, about: { en: "One of the biggest markets in the world, some 15,000 stalls on Saturdays and Sundays: clothes, crafts, plants, antiques and street food. Come in the morning before the heat; the MRT and the Skytrain stop at the gate.", he: "מהשווקים הגדולים בעולם, כ-15,000 דוכנים בשבת ובראשון: בגדים, מלאכת יד, צמחים, עתיקות ואוכל רחוב. כדאי להגיע בבוקר לפני החום, והרכבת התחתית והרכבת העילית עוצרות בשער." } },

  // Chiang Mai
  { city: "chiang-mai", id: "tha-phae-gate", q: "Tha Phae Gate", category: "landmark", tags: ["history", "photography", "free", "walking"], minutes: 30, iconicity: 0.85, name: { en: "Tha Phae Gate and the old city walls", he: "שער תא פה וחומות העיר העתיקה" }, about: { en: "The best-kept gate of the moated old city, the meeting point of the town and the start of the Sunday walking street.", he: "השער השמור ביותר של העיר העתיקה המוקפת חפיר, נקודת המפגש של העיר והתחלת מדרחוב יום ראשון." } },
  { city: "chiang-mai", id: "warorot-market", q: "Warorot Market", category: "market", tags: ["food", "local", "shopping"], minutes: 75, iconicity: 0.75, name: { en: "Warorot Market", he: "שוק ורורוט" }, about: { en: "The locals' market by the river: northern sausages, dried fruit, fabrics and everything else, busiest in the morning.", he: "השוק של המקומיים ליד הנהר: נקניקיות צפוניות, פירות מיובשים, בדים וכל השאר, הכי הומה בבוקר." } },
  { city: "chiang-mai", id: "nimmanhaemin", q: "Nimmanhaemin Road", category: "neighborhood", tags: ["food", "shopping", "nightlife", "city"], minutes: 120, iconicity: 0.72, name: { en: "Nimmanhaemin", he: "נימן (נימנהמין)" }, about: { en: "The modern quarter west of the old city: cafés, galleries, restaurants and bars along the sois off Nimman Road.", he: "הרובע המודרני ממערב לעיר העתיקה: בתי קפה, גלריות, מסעדות וברים בסמטאות של רחוב נימן." } },
  { city: "chiang-mai", id: "elephant-nature-park-trip", category: "day_trip", tags: ["nature", "kids", "iconic"], minutes: 420, iconicity: 0.88, hours: "Mo-Su 07:30-17:30", book: true, price: 3, name: { en: "Elephant Nature Park (day visit)", he: "אלפנט נייצ'ר פארק (ביקור יומי)" }, about: { en: "The best-known elephant rescue in Thailand, an hour north of the city: dozens of elephants saved from logging and riding, no riding. Book weeks ahead; the transfer is included.", he: "מקלט הפילים המוכר בתאילנד, שעה צפונה מהעיר: עשרות פילים שניצלו מכריתה ורכיבה, ואין רכיבה. מזמינים שבועות מראש, וההסעה כלולה." } },
  { city: "chiang-mai", id: "doi-inthanon-trip", category: "day_trip", tags: ["nature", "views", "adventure", "photography"], minutes: 420, iconicity: 0.8, hours: "Mo-Su 07:00-18:00", book: true, price: 2, name: { en: "Doi Inthanon day trip", he: "יום בדוי אינתנון" }, about: { en: "Thailand's highest mountain, two hours away: the twin royal pagodas, Wachirathan waterfall and a cloud-forest trail. Cool at the top; take a layer.", he: "ההר הגבוה בתאילנד, שעתיים נסיעה: שני הפגודות המלכותיות, מפל ווצ'ירתאן ושביל ביער עננים. קריר למעלה, כדאי לקחת שכבה." } },
];

// ---- Coordinates ----------------------------------------------------------------------------
const geoFile = join(process.cwd(), "scripts", "world", "islands-geo.json");
const geo: Record<string, [number, number] | null> = existsSync(geoFile) ? JSON.parse(readFileSync(geoFile, "utf8")) : {};
const world = JSON.parse(readFileSync(join(process.cwd(), "data", "world", "th.json"), "utf8")) as { cities: { slug: string; center: { lat: number; lng: number }; bbox: [number, number, number, number] }[] };
const cityOf = (slug: string) => {
  const c = world.cities.find((x) => x.slug === slug);
  if (!c) throw new Error(`no city ${slug} in data/world/th.json`);
  return c;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function locate(a: Add): Promise<[number, number] | null> {
  const key = `${a.city}|${a.q}`;
  if (key in geo) return geo[key];
  const [s, w, n, e] = cityOf(a.city).bbox;
  const params = new URLSearchParams({ q: a.q!, countrycodes: "th", format: "jsonv2", limit: "1", viewbox: `${w},${n},${e},${s}`, bounded: "1" });
  await sleep(1100);
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { "User-Agent": UA } });
  const hits = res.ok ? ((await res.json()) as { lat: string; lon: string }[]) : [];
  geo[key] = hits[0] ? [Number(Number(hits[0].lat).toFixed(5)), Number(Number(hits[0].lon).toFixed(5))] : null;
  return geo[key];
}

const places: PlaceSeed[] = [];
const missing: string[] = [];
for (const a of adds) {
  let at: [number, number] | null;
  if (a.q) at = await locate(a);
  else at = [cityOf(a.city).center.lat, cityOf(a.city).center.lng];
  if (!at) {
    missing.push(`${a.city}: ${a.q}`);
    continue;
  }
  places.push(
    placeSeedSchema.parse({
      id: `th-${a.city}-${a.id}`,
      externalId: null,
      countryCode: "TH",
      city: a.city,
      nameLocal: a.name.en,
      names: { en: a.name.en, he: a.name.he },
      category: a.category,
      tags: a.tags,
      lat: at[0],
      lng: at[1],
      elevationM: null,
      openingHours: a.hours ?? null,
      closedDates: [],
      visitMinutes: a.minutes,
      iconicity: a.iconicity,
      minAge: null,
      wheelchair: a.category === "day_trip" || a.category === "nature" ? "no" : "unknown",
      strollerOk: a.category === "nature" ? false : null,
      priceLevel: a.price ?? 0,
      website: null,
      ticketUrl: null,
      requiresAdvanceBooking: a.book ?? false,
      indoor: a.indoor ?? false,
      kidFriendly: !a.tags.includes("nightlife"),
      dataQuality: "partial",
      source: "seed",
      wikidata: null,
      summary: { en: { text: a.about.en, url: null }, he: { text: a.about.he, url: null } },
      ...(a.tripTo ? { tripTo: a.tripTo } : {}),
    }),
  );
}
writeFileSync(geoFile, JSON.stringify(geo, null, 1) + "\n");

const out = join(process.cwd(), "data", "curated");
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "th.json"),
  JSON.stringify({ note: "Written for TripZazu (scripts/world/islands.mts); coordinates from OpenStreetMap (ODbL).", boosts, hide, places }, null, 1) + "\n",
);
console.log(`TH: ${boosts.length} boosts, ${hide.length} hidden, ${places.length} added`);
if (missing.length) console.log(`not found on Nominatim:\n  ${missing.join("\n  ")}`);
