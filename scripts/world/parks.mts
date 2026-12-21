/**
 * Safari parks: hand-written destinations for the countries people visit for their wildlife.
 * The OpenStreetMap catalogue is built around city sights, so Kenya had only Nairobi and Mombasa and
 * no Maasai Mara. A park is a catalogue "city" of kind "park": the traveller sleeps in a lodge inside
 * it, and its days are dawn and late-afternoon game drives (the planner starts park days at 06:00).
 *
 * Each drive is a place at the park's lodge area (a drive leaves from the lodge and comes back), so the
 * day has no walking between them. Opening hours do the timing: a morning drive can only start
 * 06:00-06:30, an afternoon drive 15:30-15:45, so a day holds one of each.
 *
 * Centres, borders and photos: OpenStreetMap (Nominatim) and Wikipedia, looked up 2026-12-21.
 * Run: npx tsx scripts/world/parks.mts  -> data/parks/{cc}.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { poisFileSchema, type CitySeed, type PlaceSeed } from "../../src/lib/data/schemas";

type Text = { en: string; he: string };
type Kind = "morning" | "afternoon" | "balloon" | "village" | "walk" | "day";
type Spot = { id: string; kind: Kind; name: Text; about: Text; hours?: string; minutes?: number; minAge?: number; book?: boolean; price?: number; iconicity?: number };
type Park = {
  cc: string;
  slug: string;
  name: Text;
  /** Lodge area: every drive starts and ends here. */
  hub: [number, number];
  bbox: [number, number, number, number];
  image: { url: string; page: string };
  days: number;
  roadHours: number;
  flightMinutes: number | null;
  spots: Spot[];
};

const thumb = (path: string, page: string) => ({ url: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}`, page: `https://en.wikipedia.org/wiki/${page}` });

const village = (park: string, people: Text): Spot => ({
  id: "village",
  kind: "village",
  name: { en: `${people.en} village visit`, he: `ביקור בכפר ${people.he}` },
  about: {
    en: `A visit to a ${people.en} village: dances, mud-and-dung houses and a conversation about herding life. Most lodges arrange it, and the village charges an entry fee.`,
    he: `ביקור בכפר של בני ה${people.he}: ריקודים, בתים מבוץ וגללים, ושיחה על חיי הרועים. רוב הלודג'ים מתאמים את הביקור, והכפר גובה דמי כניסה.`,
  },
});

const balloon = (over: Text): Spot => ({
  id: "balloon",
  kind: "balloon",
  name: { en: `Hot-air balloon safari over ${over.en}`, he: `ספארי בכדור פורח מעל ${over.he}` },
  about: {
    en: "About an hour in the air at sunrise over the plains, then breakfast in the bush. Pick-up from the lodge is before dawn. Book ahead; it is expensive, and most operators take children from about 7.",
    he: "טיסה של כשעה עם הזריחה מעל המישורים, ואחריה ארוחת בוקר בשטח. האיסוף מהלודג' לפני עלות השחר. צריך להזמין מראש, המחיר גבוה, ורוב המפעילים לוקחים ילדים מגיל 7 בערך.",
  },
  minAge: 7,
  book: true,
  price: 4,
  iconicity: 0.9,
});

const parks: Park[] = [
  {
    cc: "KE",
    slug: "maasai-mara",
    name: { en: "Maasai Mara", he: "שמורת מסאי מארה" },
    hub: [-1.465, 35.12],
    bbox: [-1.725725, 34.7817219, -1.249622, 35.3913364],
    image: thumb("e/e9/Sunset_and_clouds_over_Maasai_Mara_savanna_landscape%2C_Kenya.jpg/330px-Sunset_and_clouds_over_Maasai_Mara_savanna_landscape%2C_Kenya.jpg", "Maasai_Mara"),
    days: 3,
    roadHours: 5.5,
    flightMinutes: 45,
    spots: [
      {
        id: "mara-river",
        kind: "morning",
        name: { en: "Morning game drive: the Mara River", he: "נסיעת תצפית בבוקר: נהר המארה" },
        about: {
          en: "Out at first light along the Mara River: pods of hippos and big crocodiles, and from about July to October the crossing points of the great wildebeest migration. Early morning is when the predators are active.",
          he: "יציאה עם אור ראשון לאורך נהר המארה: להקות היפופוטמים ותנינים גדולים, ובערך מיולי עד אוקטובר גם נקודות החצייה של נדידת הגנו הגדולה. הבוקר המוקדם הוא הזמן שבו הטורפים פעילים.",
        },
      },
      {
        id: "musiara",
        kind: "morning",
        name: { en: "Morning game drive: Musiara Marsh", he: "נסיעת תצפית בבוקר: ביצת מוסיארה" },
        about: {
          en: "The marsh in the north of the reserve, known for its lion prides and for the wildlife series filmed there. A good place to look for lions, cheetahs and leopards.",
          he: "הביצה בצפון השמורה, שהתפרסמה בזכות להקות האריות שלה ובזכות סדרות טבע שצולמו בה. מקום טוב לחפש אריות, ברדלסים ונמרים.",
        },
      },
      {
        id: "talek",
        kind: "morning",
        name: { en: "Morning game drive: Talek and the central plains", he: "נסיעת תצפית בבוקר: טאלק והמישורים המרכזיים" },
        about: {
          en: "The open grassland around the Talek River: cheetahs, lions, giraffes and zebras, the classic savanna view.",
          he: "המישורים הפתוחים סביב נהר טאלק: ברדלסים, אריות, ג'ירפות וזברות, נוף הסוואנה הקלאסי.",
        },
      },
      {
        id: "mara-triangle",
        kind: "afternoon",
        name: { en: "Afternoon game drive: the Mara Triangle", he: "נסיעת תצפית אחר הצהריים: משולש המארה" },
        about: {
          en: "The western part of the reserve, between the Mara River and the Oloololo escarpment: fewer vehicles, and the sunset against the escarpment.",
          he: "החלק המערבי של השמורה, בין נהר המארה למצוק אולולולו: פחות רכבים, ושקיעה מול המצוק.",
        },
      },
      {
        id: "paradise-plains",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Paradise Plains", he: "נסיעת תצפית אחר הצהריים: מישורי פרדייס" },
        about: {
          en: "Plains along the Mara River known for cheetahs and lions. In the late afternoon the animals become active again.",
          he: "מישורים לאורך נהר המארה שידועים בברדלסים ובאריות. אחר הצהריים המאוחר החיות חוזרות להיות פעילות.",
        },
      },
      {
        id: "sand-river",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Sand River", he: "נסיעת תצפית אחר הצהריים: נהר סאנד" },
        about: {
          en: "The south of the reserve near the Tanzanian border, where the migration usually enters Kenya in July. Quieter than the centre.",
          he: "דרום השמורה, ליד הגבול עם טנזניה, שם הנדידה נכנסת לקניה בדרך כלל ביולי. שקט יותר מהמרכז.",
        },
      },
      balloon({ en: "the Mara", he: "המארה" }),
      village("maasai-mara", { en: "Maasai", he: "מסאי" }),
    ],
  },
  {
    cc: "KE",
    slug: "amboseli",
    name: { en: "Amboseli National Park", he: "הפארק הלאומי אמבוסלי" },
    hub: [-2.66, 37.25],
    bbox: [-2.7429501, 37.0894965, -2.5375449, 37.4008588],
    image: thumb("f/fa/Elephants_at_Amboseli_national_park_against_Mount_Kilimanjaro.jpg/330px-Elephants_at_Amboseli_national_park_against_Mount_Kilimanjaro.jpg", "Amboseli_National_Park"),
    days: 2,
    roadHours: 4.5,
    flightMinutes: 45,
    spots: [
      {
        id: "enkongo-narok",
        kind: "morning",
        name: { en: "Morning game drive: Enkongo Narok swamp", he: "נסיעת תצפית בבוקר: ביצת אנקונגו נארוק" },
        about: {
          en: "The swamp fed by Kilimanjaro's snowmelt, where Amboseli's large elephant herds gather. On a clear morning the snow-capped summit of Kilimanjaro rises behind them.",
          he: "הביצה שניזונה ממי ההפשרה של הקילימנג'רו, ושבה מתרכזים עדרי הפילים הגדולים של אמבוסלי. בבוקר בהיר רואים מאחוריהם את פסגת הקילימנג'רו המושלגת.",
        },
      },
      {
        id: "sinet-delta",
        kind: "morning",
        name: { en: "Morning game drive: Sinet Delta", he: "נסיעת תצפית בבוקר: דלתת סינט" },
        about: {
          en: "Grass and thicket in the north of the park: giraffes, zebras, wildebeest and sometimes lions.",
          he: "עשב וסבך בצפון הפארק: ג'ירפות, זברות, גנו ולפעמים אריות.",
        },
      },
      {
        id: "observation-hill",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Observation Hill", he: "נסיעת תצפית אחר הצהריים: גבעת התצפית" },
        about: {
          en: "A hill where you may step out of the vehicle: a view over the swamps, the elephants and Kilimanjaro.",
          he: "גבעה שמותר לרדת בה מהרכב: תצפית על הביצות, על הפילים ועל הקילימנג'רו.",
        },
      },
      {
        id: "lake-amboseli",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Lake Amboseli", he: "נסיעת תצפית אחר הצהריים: אגם אמבוסלי" },
        about: {
          en: "The lake bed, dry most of the year, with mirages and sometimes flamingos after the rains. Sunset with an open view of Kilimanjaro.",
          he: "קרקעית האגם, שרוב השנה יבשה, עם מיראז'ים ולפעמים פלמינגו אחרי הגשמים. שקיעה עם נוף פתוח לקילימנג'רו.",
        },
      },
      village("amboseli", { en: "Maasai", he: "מסאי" }),
    ],
  },
  {
    cc: "KE",
    slug: "lake-nakuru",
    name: { en: "Lake Nakuru National Park", he: "הפארק הלאומי אגם נאקורו" },
    hub: [-0.42, 36.11],
    bbox: [-0.4956493, 36.0302228, -0.2893516, 36.1561909],
    image: thumb("9/9b/Lake-Nakuru-Baboon-Hill-View.JPG/330px-Lake-Nakuru-Baboon-Hill-View.JPG", "Lake_Nakuru_National_Park"),
    days: 1,
    roadHours: 3,
    flightMinutes: null,
    spots: [
      {
        id: "lake-shore",
        kind: "morning",
        name: { en: "Morning game drive: the lake shore", he: "נסיעת תצפית בבוקר: חוף האגם" },
        about: {
          en: "The soda lake at the heart of the park: flamingos and pelicans (their numbers change from year to year), buffaloes, and on the open ground white and black rhinos, for which the park is a sanctuary.",
          he: "האגם המלוח שבמרכז הפארק: פלמינגו ושקנאים (המספרים משתנים משנה לשנה), תאואים, ובשטחים הפתוחים קרנפים לבנים ושחורים, שהפארק הוא מקלט עבורם.",
        },
      },
      {
        id: "baboon-cliff",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Baboon Cliff and Makalia Falls", he: "נסיעת תצפית אחר הצהריים: צוק הבבונים ומפלי מקליה" },
        about: {
          en: "The view of the whole lake from Baboon Cliff, then south through the woodland to Makalia Falls. Rothschild's giraffes along the way.",
          he: "תצפית על כל האגם מצוק הבבונים, ומשם דרומה דרך היער למפלי מקליה. בדרך אפשר לפגוש ג'ירפות רוטשילד.",
        },
      },
    ],
  },
  {
    cc: "KE",
    slug: "samburu",
    name: { en: "Samburu National Reserve", he: "שמורת סמבורו" },
    hub: [0.6, 37.53],
    bbox: [0.5641207, 37.4312536, 0.6668027, 37.6468994],
    image: thumb("6/6a/Samburu_National_Reserve%2C_Kenya-26December2012.jpg/330px-Samburu_National_Reserve%2C_Kenya-26December2012.jpg", "Samburu_National_Reserve"),
    days: 2,
    roadHours: 6,
    flightMinutes: 75,
    spots: [
      {
        id: "ewaso-nyiro",
        kind: "morning",
        name: { en: "Morning game drive: the Ewaso Ng'iro river", he: "נסיעת תצפית בבוקר: נהר אוואסו נגירו" },
        about: {
          en: "The river that crosses the dry reserve and draws elephants, crocodiles and much else to its banks.",
          he: "הנהר שחוצה את השמורה הצחיחה ומושך אל גדותיו פילים, תנינים ובעלי חיים רבים.",
        },
      },
      {
        id: "buffalo-springs",
        kind: "morning",
        name: { en: "Morning game drive: Buffalo Springs", he: "נסיעת תצפית בבוקר: באפלו ספרינגס" },
        about: {
          en: "The neighbouring reserve south of the river, with springs, greener grass and fewer vehicles.",
          he: "השמורה השכנה, מדרום לנהר, עם מעיינות, עשב ירוק יותר ופחות רכבים.",
        },
      },
      {
        id: "special-five",
        kind: "afternoon",
        name: { en: "Afternoon game drive: the Samburu Special Five", he: "נסיעת תצפית אחר הצהריים: חמשת המיוחדים של סמבורו" },
        about: {
          en: "Looking for the five species rarely seen in southern Kenya: Grevy's zebra, reticulated giraffe, Beisa oryx, Somali ostrich and gerenuk.",
          he: "חיפוש אחר חמשת המינים שכמעט לא רואים בדרום קניה: זברת גרווי, ג'ירפה רשתית, אוריקס בייסה, יען סומלי וג'רנוק.",
        },
      },
      {
        id: "shaba",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Shaba", he: "נסיעת תצפית אחר הצהריים: שאבה" },
        about: {
          en: "The neighbouring reserve to the east: rocky hills, springs and wild semi-desert, with very few vehicles.",
          he: "השמורה השכנה ממזרח: גבעות סלע, מעיינות ונוף מדברי פראי, עם מעט מאוד רכבים.",
        },
      },
      village("samburu", { en: "Samburu", he: "סמבורו" }),
    ],
  },
  {
    cc: "KE",
    slug: "tsavo-east",
    name: { en: "Tsavo East National Park", he: "הפארק הלאומי צאבו מזרח" },
    hub: [-3.25, 38.7],
    bbox: [-3.687612, 38.1352414, -1.9971148, 39.2635546],
    image: thumb("0/0b/TSAVO_East_Buchuma_Gate.JPG/330px-TSAVO_East_Buchuma_Gate.JPG", "Tsavo_East_National_Park"),
    days: 2,
    roadHours: 5,
    flightMinutes: null,
    spots: [
      {
        id: "aruba-dam",
        kind: "morning",
        name: { en: "Morning game drive: Aruba Dam", he: "נסיעת תצפית בבוקר: סכר ארובה" },
        about: {
          en: "A reservoir that draws herds in the dry season: Tsavo's 'red' elephants (coated in the red soil's dust), buffaloes and lions.",
          he: "מאגר מים שמושך אליו עדרים בעונה היבשה: הפילים ה'אדומים' של צאבו (מכוסים באבק האדמה האדומה), תאואים ואריות.",
        },
      },
      {
        id: "lugard-falls",
        kind: "morning",
        name: { en: "Morning game drive: Galana River and Lugard Falls", he: "נסיעת תצפית בבוקר: נהר גלאנה ומפלי לוגרד" },
        about: {
          en: "Rapids cut into the rock along the Galana River, with crocodiles in the pools below.",
          he: "אשדות שנחצבו בסלע לאורך נהר גלאנה, עם תנינים בבריכות שמתחתם.",
        },
      },
      {
        id: "mudanda-rock",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Mudanda Rock", he: "נסיעת תצפית אחר הצהריים: סלע מודנדה" },
        about: {
          en: "A long rock you can climb, above a waterhole where elephants come to drink in the dry season.",
          he: "סלע ארוך שאפשר לטפס עליו, מעל בריכת מים שבעונה היבשה מגיעים אליה פילים לשתות.",
        },
      },
      {
        id: "kanderi",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Kanderi Swamp", he: "נסיעת תצפית אחר הצהריים: ביצת קנדרי" },
        about: {
          en: "A green area near the Voi gate with elephants, buffaloes and birds, close to the lodges.",
          he: "אזור ירוק ליד שער ווי, עם פילים, תאואים וציפורים, קרוב ללודג'ים.",
        },
      },
    ],
  },
  {
    cc: "KE",
    slug: "lake-naivasha",
    name: { en: "Lake Naivasha and Hell's Gate", he: "אגם נאיוואשה והלס גייט" },
    hub: [-0.815, 36.345],
    bbox: [-0.9129465, 36.2502951, -0.6880452, 36.4283279],
    image: thumb("f/fd/Naivasha_lake.jpg/330px-Naivasha_lake.jpg", "Lake_Naivasha"),
    days: 1,
    roadHours: 2,
    flightMinutes: null,
    spots: [
      {
        id: "boat",
        kind: "day",
        name: { en: "Boat ride on Lake Naivasha", he: "שייט באגם נאיוואשה" },
        about: {
          en: "A small boat among pods of hippos, with fish eagles snatching fish from the water.",
          he: "שייט בסירה קטנה בין להקות היפופוטמים, עם עיטי דגים שחוטפים דגים מהמים.",
        },
        hours: "Mo-Su 07:00-17:30",
        minutes: 90,
      },
      {
        id: "crescent-island",
        kind: "day",
        name: { en: "Walking safari on Crescent Island", he: "ספארי רגלי באי קרסנט" },
        about: {
          en: "A guided walk among giraffes, zebras and wildebeest, with no large predators: one of the few ways to see them on foot.",
          he: "הליכה מודרכת בין ג'ירפות, זברות וגנו, בלי טורפים גדולים: אחת הדרכים הבודדות לראות אותן ברגל.",
        },
        hours: "Mo-Su 08:00-17:00",
        minutes: 120,
      },
      {
        id: "hells-gate",
        kind: "day",
        name: { en: "Hell's Gate National Park by bike", he: "הפארק הלאומי הלס גייט באופניים" },
        about: {
          en: "One of the few parks in Kenya where you may cycle among zebras, giraffes and buffaloes. At the end of the road a narrow gorge to walk between rock walls. About 20 minutes from the lake by car.",
          he: "אחד הפארקים הבודדים בקניה שמותר לרכוב בהם על אופניים בין זברות, ג'ירפות ותאואים. בסוף הדרך ערוץ צר להליכה בין קירות סלע. כ-20 דקות נסיעה מהאגם.",
        },
        hours: "Mo-Su 07:00-17:00",
        minutes: 240,
        price: 2,
      },
    ],
  },
  {
    cc: "TZ",
    slug: "serengeti",
    name: { en: "Serengeti National Park", he: "הפארק הלאומי סרנגטי" },
    hub: [-2.43, 34.82],
    bbox: [-3.3239331, 33.8646839, -1.4188405, 35.2667581],
    image: thumb("0/0b/Serengeti-Landscape-2012.JPG/330px-Serengeti-Landscape-2012.JPG", "Serengeti_National_Park"),
    days: 3,
    roadHours: 8,
    flightMinutes: 75,
    spots: [
      {
        id: "seronera",
        kind: "morning",
        name: { en: "Morning game drive: the Seronera valley", he: "נסיעת תצפית בבוקר: עמק סרונרה" },
        about: {
          en: "The heart of the Serengeti: the Seronera River lined with acacias and sausage trees where leopards rest, and lions on the plains around it. The area with the most wildlife all year round.",
          he: "לב הסרנגטי: נהר סרונרה עם עצי שיטה ועצי נקניק שבהם נחים נמרים, ואריות במישורים מסביב. האזור עם הכי הרבה חיות לאורך כל השנה.",
        },
      },
      {
        id: "moru-kopjes",
        kind: "morning",
        name: { en: "Morning game drive: Moru Kopjes", he: "נסיעת תצפית בבוקר: גבעות מורו" },
        about: {
          en: "Granite outcrops south of Seronera where lions rest on the rocks, with old Maasai rock paintings.",
          he: "גבעות גרניט מדרום לסרונרה, שאריות נחים על הסלעים שלהן, עם ציורי סלע עתיקים של המסאי.",
        },
      },
      {
        id: "migration",
        kind: "morning",
        name: { en: "Morning game drive: following the Great Migration", he: "נסיעת תצפית בבוקר: בעקבות הנדידה הגדולה" },
        about: {
          en: "Where the herds are depends on the season: roughly December to March in the south (Ndutu, the calving season), June and July in the west, August to October in the north near the Mara River. Guides know where they are this week.",
          he: "מיקום העדרים תלוי בעונה: בערך בדצמבר עד מרץ בדרום (נדוטו, עונת ההמלטות), ביוני וביולי במערב, ובאוגוסט עד אוקטובר בצפון, ליד נהר המארה. המדריכים יודעים איפה הם השבוע.",
        },
      },
      {
        id: "retima",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Retima Hippo Pool", he: "נסיעת תצפית אחר הצהריים: בריכת ההיפופוטמים רטימה" },
        about: {
          en: "A pool where dozens of hippos crowd together, north of Seronera.",
          he: "בריכה מצפון לסרונרה שבה מצטופפים עשרות היפופוטמים.",
        },
      },
      {
        id: "simba-kopjes",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Simba Kopjes", he: "נסיעת תצפית אחר הצהריים: גבעות סימבה" },
        about: {
          en: "Rock outcrops by the road from Ngorongoro to Seronera; their name ('simba' is lion in Swahili) says what to look for.",
          he: "גבעות סלע ליד הדרך מנגורונגורו לסרונרה, ששמן ('סימבה' זה אריה בסוואהילית) מסביר מה מחפשים שם.",
        },
      },
      {
        id: "masai-kopjes",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Masai Kopjes", he: "נסיעת תצפית אחר הצהריים: גבעות מסאי" },
        about: {
          en: "Rock outcrops east of Seronera, a good place to find lion prides in the late afternoon light.",
          he: "גבעות סלע ממזרח לסרונרה, מקום טוב למצוא להקות אריות באור של אחר הצהריים המאוחר.",
        },
      },
      balloon({ en: "the Serengeti", he: "הסרנגטי" }),
    ],
  },
  {
    cc: "TZ",
    slug: "ngorongoro",
    name: { en: "Ngorongoro Crater", he: "מכתש נגורונגורו" },
    hub: [-3.22, 35.53],
    bbox: [-3.2676946, 35.4762137, -3.0842788, 35.6782265],
    image: thumb("7/76/Ngorongoro-1001-2.jpg/330px-Ngorongoro-1001-2.jpg", "Ngorongoro_Conservation_Area"),
    // Two nights: the crater floor takes most of a day and the arrival day starts after lunch.
    days: 2,
    roadHours: 3.5,
    flightMinutes: null,
    spots: [
      {
        id: "crater-floor",
        kind: "day",
        name: { en: "Game drive on the Ngorongoro Crater floor", he: "ירידה למכתש נגורונגורו" },
        about: {
          en: "A drive on the floor of a collapsed volcano, with a very dense concentration of wildlife in a small area: lions, elephants, buffaloes, hippos and sometimes black rhino. Time on the crater floor is limited, so tours go down early.",
          he: "נסיעה בתחתית לוע של הר געש שקרס, עם ריכוז גדול מאוד של חיות בשטח קטן: אריות, פילים, תאואים, היפופוטמים ולפעמים קרנף שחור. זמן השהייה בתחתית המכתש מוגבל, ולכן יורדים מוקדם.",
        },
        hours: "Mo-Su 06:00-18:00",
        minutes: 300,
        iconicity: 0.97,
      },
      {
        id: "rim-view",
        kind: "day",
        name: { en: "Ngorongoro crater rim viewpoint", he: "תצפית משפת מכתש נגורונגורו" },
        about: {
          en: "The view from the rim, about 600 m above the crater floor, over the whole caldera and its lake.",
          he: "התצפית משפת המכתש, כ-600 מטר מעל התחתית, על כל הלוע ועל האגם שבו.",
        },
        hours: "Mo-Su 06:00-19:00",
        minutes: 30,
        iconicity: 0.8,
      },
      village("ngorongoro", { en: "Maasai", he: "מסאי" }),
    ],
  },
  {
    cc: "TZ",
    slug: "tarangire",
    name: { en: "Tarangire National Park", he: "הפארק הלאומי טרנגירה" },
    hub: [-3.9, 35.97],
    bbox: [-4.5700237, 35.8520305, -3.6793322, 36.3084214],
    image: thumb("5/52/Tarangine_%2862%29.jpg/330px-Tarangine_%2862%29.jpg", "Tarangire_National_Park"),
    days: 1,
    roadHours: 2,
    flightMinutes: null,
    spots: [
      {
        id: "tarangire-river",
        kind: "morning",
        name: { en: "Morning game drive: the Tarangire River", he: "נסיעת תצפית בבוקר: נהר טרנגירה" },
        about: {
          en: "In the dry season (about June to October) the river is the main water in the area and large elephant herds come to it, among giant baobabs.",
          he: "בעונה היבשה (בערך יוני עד אוקטובר) הנהר הוא מקור המים העיקרי באזור, ועדרי פילים גדולים מגיעים אליו, בין עצי באובב ענקיים.",
        },
      },
      {
        id: "silale",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Silale Swamp", he: "נסיעת תצפית אחר הצהריים: ביצת סילאלה" },
        about: {
          en: "A swamp that stays green in the dry season, with elephants, buffaloes, many birds and sometimes lions.",
          he: "ביצה שנשארת ירוקה גם בעונה היבשה, עם פילים, תאואים, הרבה ציפורים ולפעמים אריות.",
        },
      },
    ],
  },
  {
    cc: "TZ",
    slug: "lake-manyara",
    name: { en: "Lake Manyara National Park", he: "הפארק הלאומי אגם מניארה" },
    hub: [-3.38, 35.82],
    bbox: [-3.795626, 35.5475329, -3.370176, 35.8688517],
    image: thumb("4/48/Lake_Manyara_Wildlife.jpg/330px-Lake_Manyara_Wildlife.jpg", "Lake_Manyara_National_Park"),
    days: 1,
    roadHours: 2,
    flightMinutes: null,
    spots: [
      {
        id: "forest-shore",
        kind: "day",
        name: { en: "Game drive: the groundwater forest and the lake shore", he: "נסיעת תצפית: היער וחוף האגם" },
        about: {
          en: "A green forest fed by groundwater, with baboon troops and blue monkeys, then the lake shore with birds, hippos and, at times, lions that climb trees.",
          he: "יער ירוק שניזון ממי תהום, עם להקות בבונים וקופים כחולים, ובהמשך חוף האגם עם ציפורים, היפופוטמים ולפעמים אריות שמטפסים על עצים.",
        },
        hours: "Mo-Su 06:30-18:00",
        minutes: 240,
        iconicity: 0.9,
      },
      {
        id: "treetop-walkway",
        kind: "day",
        name: { en: "Treetop walkway", he: "שביל צמרות העצים" },
        about: {
          en: "Suspension bridges at canopy height: about an hour's walk looking down on the monkeys and birds.",
          he: "גשרים תלויים בגובה צמרות היער: הליכה של כשעה עם מבט מלמעלה על הקופים והציפורים.",
        },
        hours: "Mo-Su 08:00-17:00",
        minutes: 60,
        book: false,
        price: 2,
        iconicity: 0.7,
      },
    ],
  },
  {
    cc: "ZA",
    slug: "kruger",
    name: { en: "Kruger National Park", he: "הפארק הלאומי קרוגר" },
    hub: [-24.996, 31.592],
    bbox: [-25.5299413, 30.88753, -22.32839, 32.0337161],
    image: thumb("f/f0/Kruger_Zebra.JPG/330px-Kruger_Zebra.JPG", "Kruger_National_Park"),
    days: 3,
    roadHours: 5,
    flightMinutes: 60,
    spots: [
      {
        id: "sabie-river",
        kind: "morning",
        name: { en: "Morning game drive: the Sabie River road", he: "נסיעת תצפית בבוקר: דרך נהר סאבי" },
        about: {
          en: "The road between Skukuza and Lower Sabie along the Sabie River, one of the richest stretches of the park: leopards, elephants, hippos and sometimes wild dogs. The gates open at sunrise.",
          he: "הדרך בין סקוקוזה ללואר סאבי לאורך נהר סאבי, מהקטעים העשירים ביותר בחיות בפארק: נמרים, פילים, היפופוטמים ולפעמים כלבי בר. השערים נפתחים עם הזריחה.",
        },
      },
      {
        id: "satara",
        kind: "morning",
        name: { en: "Morning game drive: the Satara plains", he: "נסיעת תצפית בבוקר: מישורי סאטרה" },
        about: {
          en: "Open grassland in the centre of the park with large herds, and the lions, cheetahs and hyenas that follow them.",
          he: "מישורי עשב פתוחים במרכז הפארק עם עדרים גדולים, ואריות, ברדלסים וצבועים שעוקבים אחריהם.",
        },
      },
      {
        id: "bush-walk",
        kind: "walk",
        name: { en: "Guided morning bush walk", he: "הליכה מודרכת בשטח" },
        about: {
          en: "A few hours on foot with two armed rangers in the early morning: tracks, plants and small creatures you never see from a car. Book ahead; usually from age 12.",
          he: "כמה שעות ברגל עם שני פקחים חמושים, בשעות הבוקר המוקדמות: עקבות, צמחים וחיות קטנות שלא רואים מהרכב. צריך להזמין מראש, בדרך כלל מגיל 12.",
        },
        minAge: 12,
        book: true,
        iconicity: 0.85,
      },
      {
        id: "sunset-dam",
        kind: "afternoon",
        name: { en: "Afternoon game drive: Lower Sabie and Sunset Dam", he: "נסיעת תצפית אחר הצהריים: לואר סאבי וסכר השקיעה" },
        about: {
          en: "A small dam by Lower Sabie camp with crocodiles, hippos and animals coming to drink before sunset. Be back in camp before the gates close.",
          he: "סכר קטן ליד מחנה לואר סאבי, עם תנינים, היפופוטמים וחיות שבאות לשתות לפני השקיעה. צריך לחזור למחנה לפני שהשערים נסגרים.",
        },
      },
      {
        id: "olifants",
        kind: "afternoon",
        name: { en: "Afternoon game drive: the Olifants River lookout", he: "נסיעת תצפית אחר הצהריים: תצפית נהר אוליפנטס" },
        about: {
          en: "Olifants camp sits on a cliff above the river, one of the finest views in the park, with elephants and crocodiles in the water below.",
          he: "מחנה אוליפנטס יושב על צוק מעל הנהר, עם אחד הנופים היפים בפארק, ופילים ותנינים במים שמתחת.",
        },
      },
      {
        id: "sunset-drive",
        kind: "day",
        name: { en: "Guided sunset drive", he: "נסיעת שקיעה מודרכת" },
        about: {
          en: "An open vehicle with a park guide that leaves before sunset and returns after dark with a spotlight: a chance to see the night animals. Book at the camp.",
          he: "רכב פתוח עם מדריך של הפארק שיוצא לפני השקיעה וחוזר אחרי החשכה, עם פנס חיפוש: הזדמנות לראות חיות לילה. מזמינים במחנה.",
        },
        hours: "Mo-Su 16:00-19:00",
        minutes: 180,
        book: true,
        iconicity: 0.85,
      },
    ],
  },
];

/** Places that belong to a catalogue city rather than a park. */
const extras: (Spot & { cc: string; city: string; at: [number, number]; wikidata: string | null })[] = [
  {
    cc: "KE",
    city: "nairobi",
    id: "nairobi-national-park",
    kind: "day",
    at: [-1.3863, 36.8737],
    wikidata: "Q739993",
    name: { en: "Nairobi National Park", he: "הפארק הלאומי של ניירובי" },
    about: {
      en: "A real safari park at the edge of the city: lions, rhinos, giraffes and buffaloes with Nairobi's skyline behind them. Best early in the morning.",
      he: "פארק ספארי אמיתי בשולי העיר: אריות, קרנפים, ג'ירפות ותאואים, עם קו הרקיע של ניירובי ברקע. כדאי להגיע מוקדם בבוקר.",
    },
    hours: "Mo-Su 06:00-18:00",
    minutes: 240,
    price: 3,
    iconicity: 0.9,
  },
];

const timing: Record<Kind, { hours: string; minutes: number }> = {
  morning: { hours: "Mo-Su 06:00-10:00", minutes: 210 },
  balloon: { hours: "Mo-Su 06:00-10:00", minutes: 210 },
  walk: { hours: "Mo-Su 06:00-10:00", minutes: 210 },
  afternoon: { hours: "Mo-Su 15:30-18:45", minutes: 180 },
  village: { hours: "Mo-Su 10:00-16:00", minutes: 90 },
  day: { hours: "Mo-Su 08:00-17:00", minutes: 120 },
};

function place(cc: string, city: string, spot: Spot, at: [number, number], wikidata: string | null = null): PlaceSeed {
  const t = timing[spot.kind];
  const drive = spot.kind === "morning" || spot.kind === "afternoon";
  return {
    id: `${cc.toLowerCase()}-${city}-${spot.id}`,
    externalId: null,
    countryCode: cc,
    city,
    nameLocal: spot.name.en,
    names: { en: spot.name.en, he: spot.name.he },
    category: spot.kind === "village" ? "landmark" : "nature",
    tags: spot.kind === "village" ? ["local", "history", "kids", "photography"] : ["nature", "adventure", "photography", "kids", "iconic", "attractions", "views"],
    lat: at[0],
    lng: at[1],
    elevationM: null,
    openingHours: spot.hours ?? t.hours,
    closedDates: [],
    visitMinutes: spot.minutes ?? t.minutes,
    iconicity: spot.iconicity ?? (drive ? 0.95 : spot.kind === "village" ? 0.6 : 0.85),
    minAge: spot.minAge ?? null,
    wheelchair: spot.kind === "walk" ? "no" : "limited",
    strollerOk: spot.kind === "walk" || spot.kind === "balloon" ? false : null,
    priceLevel: spot.price ?? 3,
    website: null,
    ticketUrl: null,
    requiresAdvanceBooking: spot.book ?? false,
    indoor: false,
    kidFriendly: spot.kind !== "balloon" && spot.kind !== "walk",
    dataQuality: "partial",
    source: "seed",
    wikidata,
    summary: { en: { text: spot.about.en, url: null }, he: { text: spot.about.he, url: null } },
  };
}

const out = join(process.cwd(), "data", "parks");
mkdirSync(out, { recursive: true });
for (const cc of [...new Set([...parks.map((p) => p.cc), ...extras.map((e) => e.cc)])]) {
  const cities: CitySeed[] = parks
    .filter((p) => p.cc === cc)
    .map((p) => ({
      slug: p.slug,
      countryCode: cc,
      names: { en: p.name.en, he: p.name.he },
      center: { lat: p.hub[0], lng: p.hub[1] },
      bbox: p.bbox,
      image: p.image,
      kind: "park" as const,
      park: { days: p.days, roadHours: p.roadHours, flightMinutes: p.flightMinutes },
    }));
  const places = [
    ...parks.filter((p) => p.cc === cc).flatMap((p) => p.spots.map((s) => place(cc, p.slug, s, p.hub))),
    ...extras.filter((e) => e.cc === cc).map((e) => place(cc, e.city, e, e.at, e.wikidata)),
  ];
  const file = poisFileSchema.parse({ generatedAt: "2026-12-21", attribution: "Written for TripZazu; park borders from OpenStreetMap (ODbL), photos from Wikipedia (CC BY-SA)", cities, places });
  writeFileSync(join(out, `${cc.toLowerCase()}.json`), JSON.stringify(file, null, 1) + "\n");
  console.log(`${cc}: ${cities.length} parks, ${places.length} places`);
}
