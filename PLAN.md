# Triplan — תוכנית בנייה (PLAN.md)

> מסמך זה נכתב לפני שורת קוד אחת. הוא מתאר מה נבנה, איך, באיזה סדר, ואילו החלטות התקבלו בלי לשאול.
> תאריך: 2026-09-03. מקור הדרישות: `triplan-claude-code-prompt.md`.

---

## 1. מה זה Triplan במשפט

אפליקציית ווב (PWA) שבה ממלאים שאלון של ~3 דקות ומקבלים תוכנית טיול יומית, שעה-שעה, שמתחשבת בקצב, בגילאים, בתחבורה, במלון ובשעות הפתיחה — ניתנת לעריכה, לשיתוף, לייצוא ולשימוש אופליין.

---

## 2. בחירות טכנולוגיות (מה ולמה)

| תחום | בחירה | הערה / סטייה מהמסמך |
|---|---|---|
| Framework | **Next.js 15** (App Router) + **TypeScript strict** | כמו במסמך |
| UI | **Tailwind CSS v4** + **shadcn/ui** + **Framer Motion** | כמו במסמך |
| i18n | **next-intl** עם routing לפי locale (`/he`, `/en`, …) | כמו במסמך. ברירת מחדל: עברית |
| DB / ORM | **Prisma** + SQLite בפיתוח, **PostgreSQL** בפרודקשן | **סטייה קטנה:** לא נשתמש ב-`enum` של Prisma (תמיכה חלקית ב-SQLite). ערכים כאלה יישמרו כ-`String` ויאומתו ב-Zod |
| Auth | **Auth.js v5** (הגרסה החדשה של NextAuth) — Google + Email magic link | מצב אורח מלא קודם. הרשמה אמיתית דורשת מפתחות Google ושירות מייל (Resend) — ראה שאלות |
| Data fetching | **TanStack Query** + **Zod** על כל קלט ועל כל תשובת API חיצוני | כמו במסמך |
| מפות | **MapLibre GL** + אריחי OSM (OpenFreeMap / Carto) | כמו במסמך |
| PWA | **@serwist/next** | **סטייה:** `next-pwa` לא מתוחזק ולא תומך טוב ב-App Router של Next 15. Serwist הוא הממשיך הרשמי שלו |
| בדיקות | **Vitest** (מנוע התכנון, providers) + **Playwright** (זרימות UI, RTL) | כמו במסמך |
| Deploy | **Vercel** + Postgres מנוהל (Neon) | SQLite לא עובד ב-Vercel (הדיסק זמני). ראה שאלות |
| AI chat | **Anthropic API** (Claude) עם structured output → פעולות עריכה מבניות על ה-Itinerary | דורש מפתח. במצב דמו הכפתור מוצג עם הסבר "דורש מפתח" |

---

## 3. מבנה הפרויקט

```
triplan/
├── PLAN.md
├── README.md
├── .env.example
├── prisma/
│   ├── schema.prisma
│   └── seed.ts                  <- מדינות + POIs ל-3 יעדי דמו
├── messages/
│   ├── he.json  en.json  ar.json  ru.json  es.json  fr.json
│   ├── de.json  it.json  pt.json  zh-CN.json  ja.json  hi.json
├── data/
│   ├── countries.json           <- snapshot של REST Countries (עובד אופליין ובלי מפתח)
│   └── pois/{country}.json      <- דאטה ידני-למחצה ל-3 יעדי הדמו
├── src/
│   ├── app/[locale]/
│   │   ├── (marketing)/page.tsx           <- דף נחיתה
│   │   ├── plan/[step]/page.tsx           <- ה-Wizard (10 שלבים)
│   │   ├── trip/[id]/page.tsx             <- תצוגת התוכנית (timeline/מפה/לוח שנה/רשימה)
│   │   ├── trip/[id]/now/page.tsx         <- מצב "עכשיו" בשטח
│   │   ├── share/[token]/page.tsx         <- צפייה read-only
│   │   ├── know-before/[country]/page.tsx <- "לדעת לפני הטיול"
│   │   ├── gallery/page.tsx               <- תוכניות מוכנות
│   │   ├── profile/page.tsx
│   │   └── disclosure/page.tsx            <- גילוי נאות (קישורי שותפים)
│   ├── app/api/                           <- route handlers (planner, export, share, ai)
│   ├── components/
│   │   ├── ui/            <- shadcn
│   │   ├── wizard/
│   │   ├── itinerary/     <- DayCard, ActivityCard, Timeline, MapView, CalendarView
│   │   └── layout/
│   ├── lib/
│   │   ├── planner/       <- המנוע. pure functions בלבד. אפס תלות ב-React/DB/רשת
│   │   │   ├── types.ts          (TripPreferences, Itinerary, POI, ...)
│   │   │   ├── budgets.ts        (תקציב זמן/מרחק יומי)
│   │   │   ├── scoring.ts        (ניקוד POI לפי העדפות)
│   │   │   ├── clustering.ts     (אשכולות גיאוגרפיים)
│   │   │   ├── routing.ts        (סדר ביקור בתוך יום, TSP מקורב)
│   │   │   ├── scheduling.ts     (שיבוץ לשעות, שעות פתיחה, הפסקות)
│   │   │   ├── multiBase.ts      (מסלול נודד / טיולי כוכב)
│   │   │   ├── variety.ts        (גיוון בין ימים, יום קל אחרי קשה)
│   │   │   ├── validate.ts       (בדיקת שפיות — חובה לפני החזרה)
│   │   │   ├── explain.ts        (יצירת reason לכל שיבוץ)
│   │   │   └── index.ts          (generateItinerary, replanDay, swapActivity, ...)
│   │   ├── providers/     <- שכבת הפשטה + mocks
│   │   │   ├── types.ts          (interfaces: PoiProvider, RoutingProvider, WeatherProvider, ...)
│   │   │   ├── registry.ts       (בוחר ספק לפי env; נפילה ל-mock + באנר דמו)
│   │   │   ├── countries/  pois/  routing/  weather/  holidays/  currency/
│   │   │   ├── hotels/  tickets/  flights/   (deep links בלבד)
│   │   │   └── affiliate.ts      (buildAffiliateLink — נקודת יציאה יחידה)
│   │   ├── i18n/
│   │   ├── export/        <- pdf, ics, gpx, kml
│   │   ├── offline/       <- שמירת תוכנית + אריחי מפה
│   │   ├── guest/         <- localStorage + מיגרציה לחשבון
│   │   └── db.ts
│   └── styles/
├── tests/
│   ├── unit/planner/      <- תרחישים: משפחה+תינוק, זוג 70+, זוג ספורטיבי פעם 3, קבוצה עם רכב
│   └── e2e/               <- Playwright
└── scripts/
    ├── i18n-check.ts      <- מפתחות חסרים -> נכשל ב-CI
    └── fetch-countries.ts <- מרענן את data/countries.json
```

---

## 4. סכימת נתונים (Prisma)

```prisma
model User {
  id            String   @id @default(cuid())
  email         String?  @unique
  name          String?
  image         String?
  locale        String   @default("he")
  units         String   @default("metric")     // metric | imperial
  currency      String   @default("ILS")
  profile       TravelerProfile?
  trips         Trip[]
  visited       VisitedPlace[]
  memberships   TripMember[]
  createdAt     DateTime @default(now())
}

model TravelerProfile {         // העדפות שנשמרות בין טיולים
  id            String  @id @default(cuid())
  userId        String  @unique
  user          User    @relation(fields: [userId], references: [id])
  defaults      Json    // TripPreferences חלקי: קצב, תחומי עניין, תקציב, נגישות
}

model Trip {
  id            String   @id @default(cuid())
  ownerId       String?                          // null = אורח (נשמר רק ב-localStorage עד הרשמה)
  owner         User?    @relation(fields: [ownerId], references: [id])
  title         String
  status        String   @default("draft")        // draft | planned | active | done
  preferences   Json                              // TripPreferences (Zod-validated)
  startDate     DateTime
  endDate       DateTime
  countries     String   // JSON array של ISO codes (עד 3)
  baseMode      String   // single | multi | auto
  days          Day[]
  accommodations Accommodation[]
  members       TripMember[]
  shareToken    String?  @unique
  shareCanEdit  Boolean  @default(false)
  packingList   Json?
  checklist     Json?
  budget        Json?    // תקציב מוערך מחושב
  journal       Json?    // יומן טיול אחרי הנסיעה
  isTemplate    Boolean  @default(false)         // לגלריה
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model Day {
  id            String   @id @default(cuid())
  tripId        String
  trip          Trip     @relation(fields: [tripId], references: [id], onDelete: Cascade)
  index         Int                               // 0-based
  date          DateTime
  clusterId     String?
  baseAccommodationId String?
  stats         Json     // { walkKm, elevationM, activeMinutes, transitMinutes, intensity }
  weather       Json?    // תחזית / נורמלים
  rainPlan      Json?    // חלופה מקורה
  warnings      Json     // [{ code, message, severity }]
  activities    Activity[]
  @@unique([tripId, index])
}

model Activity {
  id            String   @id @default(cuid())
  dayId         String
  day           Day      @relation(fields: [dayId], references: [id], onDelete: Cascade)
  placeId       String?
  place         Place?   @relation(fields: [placeId], references: [id])
  kind          String   // visit | meal | transit | rest | hotel_checkin | hotel_checkout | free
  order         Int
  startMin      Int      // דקות מחצות
  endMin        Int
  locked        Boolean  @default(false)
  reason        String?  // "קרוב למלון, 12 דק' הליכה"
  transitFromPrev Json?  // { mode, minutes, meters }
  bookingUrl    String?
  notes         String?
  votes         Json?    // { userId: "up" | "down" }
}

model Place {                    // POI — מקור: seed / OSM / Google
  id            String   @id @default(cuid())
  externalId    String?  @unique   // "osm:node:123" / "google:ChIJ..."
  countryCode   String
  city          String?
  nameLocal     String            // "Museo del Prado"
  names         Json              // { he: "מוזיאון הפראדו", en: "Prado Museum", ... }
  category      String            // museum | park | viewpoint | landmark | beach | market | ...
  tags          Json              // ["history", "art", "kids-ok"]
  lat           Float
  lng           Float
  elevationM    Float?
  openingHours  String?           // בפורמט OSM opening_hours
  closedDates   Json?             // ["2026-12-25"]
  visitMinutes  Int               // משך ביקור טיפוסי
  iconicity     Float             // 0-1
  minAge        Int?
  wheelchair    String?           // yes | limited | no | unknown
  strollerOk    Boolean?
  priceLevel    Int?              // 0-4
  ticketUrl     String?
  requiresAdvanceBooking Boolean  @default(false)
  dataQuality   String   @default("unverified")  // verified | partial | unverified
  source        String            // seed | osm | google | user
  activities    Activity[]
  visited       VisitedPlace[]
}

model Accommodation {
  id            String   @id @default(cuid())
  tripId        String
  trip          Trip     @relation(fields: [tripId], references: [id], onDelete: Cascade)
  name          String?
  type          String   // hostel | 3star | 4star | 5star | apartment | boutique | camping
  lat           Float?
  lng           Float?
  checkIn       DateTime
  checkOut      DateTime
  locationPref  String?  // center | station | beach | quiet
  bookingUrl    String?
}

model TripMember {               // תכנון משותף
  id      String @id @default(cuid())
  tripId  String
  userId  String
  role    String // owner | editor | viewer
  trip    Trip   @relation(fields: [tripId], references: [id], onDelete: Cascade)
  user    User   @relation(fields: [userId], references: [id])
  @@unique([tripId, userId])
}

model VisitedPlace {             // "כבר ביקרתי"
  id       String   @id @default(cuid())
  userId   String
  placeId  String
  when     DateTime?
  user     User     @relation(fields: [userId], references: [id])
  place    Place    @relation(fields: [placeId], references: [id])
  @@unique([userId, placeId])
}

model Country {                  // snapshot מ-REST Countries
  code        String @id        // ISO 3166-1 alpha-2
  names       Json               // { he, en, local, ... }
  flag        String             // emoji
  currency    String
  languages   Json
  drivingSide String
  callingCode String
  timezone    String
  lat         Float
  lng         Float
  region      String
}
```

**טיפוסים מרכזיים ב-`src/lib/planner/types.ts`** (מוגדרים ב-Zod, נגזרים ל-TS):

- `TripPreferences` — כל תשובות ה-Wizard: `destinations[]`, `dates`, `party` (מבוגרים / ילדים+גילאים / תינוקות+עגלה / 65+), `visitNumber` (1/2/3+), `effort` (low/med/high), `accessibility[]`, `transport{mode: weight}`, `carOptions`, `interests` (מדורגים), `budget`, `hotel{type, locationPref, baseMode}`, `flightTimes?`, `alreadySeen[]`.
- `Itinerary` — `days[]` → `blocks[]` → `activities[]`, עם `stats`, `warnings`, `rainPlan` לכל יום, ו-`reason` לכל פעילות.
- `POI` — המקבילה הטהורה של `Place` (בלי Prisma).

---

## 5. ארכיטקטורת מנוע התכנון (`src/lib/planner/`)

טהור לחלוטין: קלט → פלט, בלי רשת, בלי DB, בלי React. כל דאטה חיצוני (POIs, מטריצת זמנים, מזג אוויר, חגים) מגיע **כפרמטר**. זה מה שמאפשר לבדוק אותו ביחידות.

**צינור (pipeline):**

1. **`computeBudgets(prefs)`** → תקציב זמן יומי (8–10 שעות, מופחת עם ילדים / 65+ / מעט הליכה), תקציב מרחק (ק"מ), buffer 20%, חלון ארוחת צהריים, מגבלת נסיעה מהבסיס (3 שעות הלוך-חזור, 2 עם ילדים).
2. **`filterPois(pois, prefs)`** → מסיר: מגבלות גיל/גובה, אי-נגישות (כיסא גלגלים / עגלה), "כבר ראיתי", קטגוריות שהמשתמש דחה.
3. **`scorePois(pois, prefs)`** → ציון 0–1 מ: התאמה לתחומי עניין (משוקלל לפי דירוג), `iconicity` (הפוך לפי מספר ביקור), התאמה לילדים, מחיר מול תקציב, רגישות למזג אוויר.
4. **`clusterPois(pois, travelMatrix)`** → DBSCAN על קואורדינטות + זמן נסיעה בפועל. פלט: אשכולות עם מרכז, רדיוס, וזמן נסיעה מהבסיס.
5. **`assignDays(clusters, days, prefs)`** → כל יום = אשכול אחד או שניים סמוכים. יום ראשון/אחרון = חצי עומס. אשכול רחוק = יום שלם. multi-base: TSP מקורב על אשכולות → מסלול מלונות עם מינימום העברות, העברות בבוקר ולא ביום עם אטרקציה גדולה.
6. **`scheduleDay(day, pois, opening, weather)`** → סדר ביקור (nearest-neighbor + 2-opt), שיבוץ לשעות עם שעות פתיחה, הפסקות כל 2–3 שעות עם ילדים, מקסימום 2 מוזיאונים ליום עם ילדים, ארוחת צהריים, `rainPlan` מאותו אשכול.
7. **`applyVariety(days)`** → מונע שני ימים דומים ברצף, מכניס יום קל אחרי יום מאומץ.
8. **`explain(itinerary)`** → `reason` קצר לכל פעילות.
9. **`validate(itinerary, budgets)`** → **חובה.** נכשל אם: יום חורג מתקציב מרחק/זמן, אתר סגור בתאריכו, קפיצה גיאוגרפית לא סבירה, מוזיאון ביום סגירה. פלט: רשימת `warnings` + `errors`. המנוע לא מחזיר תוכנית עם `errors`.

**פעולות עריכה (גם הן טהורות):** `moveActivity`, `swapActivity` (3 חלופות מאותו אשכול ותקציב זמן), `rebalanceDay(lighter | heavier)`, `rebuildUnlocked` (שומר 📌), `applyAiEdits(itinerary, structuredOps[])`.

---

## 6. שכבת ספקים (`src/lib/providers/`)

לכל קטגוריה `interface` אחד + מימוש אמיתי + מימוש mock. `registry.ts` בוחר לפי env var; אם חסר → mock + באנר "מצב דמו".

| קטגוריה | ספק אמיתי | mock / ללא מפתח | דורש מפתח? |
|---|---|---|---|
| מדינות | REST Countries | snapshot ב-`data/countries.json` | לא |
| POIs | Overpass (OSM) → Google Places (אופציה) | `data/pois/*.json` ל-3 יעדים | Overpass: לא. Google: כן |
| ניתוב | OSRM ציבורי / Valhalla | הערכה לפי מרחק אווירי × מקדם | לא (עם מגבלת קצב) |
| מזג אוויר | Open-Meteo (תחזית 16 יום + נורמלים) | נורמלים עונתיים קבועים | לא |
| חגים | Nager.Date | רשימה קטנה ב-seed | לא |
| מטבע | frankfurter.app (חינמי, בלי מפתח) | שערים קבועים ב-seed | לא |
| גובה | Open-Meteo Elevation | 0 + סימון "לא ידוע" | לא |
| מלונות | Booking / Hotels.com / Agoda / Hostelworld | אותו deep link בלי affiliate id | affiliate id אופציונלי |
| כרטיסים | GetYourGuide / Viator / Tiqets / Klook | deep link לחיפוש | affiliate id אופציונלי |
| טיסות | Kiwi / Skyscanner | deep link | אופציונלי |
| AI | Anthropic | כפתור מושבת + הסבר | כן |

**כל קישור חיצוני** עובר דרך `buildAffiliateLink()` יחיד, נפתח ב-`target="_blank" rel="noopener noreferrer sponsored"`, מסומן בממשק, ומוסבר בעמוד גילוי נאות.

**אל תמציא:** POI בלי קואורדינטות / שעות אמיתיות → `dataQuality: 'unverified'` + הודעה "לא אומת — בדוק לפני היציאה".

---

## 7. i18n

- `messages/{locale}.json`, 12 שפות. עברית ברירת מחדל, זיהוי מ-`Accept-Language`, בורר שפה נשמר ב-cookie.
- `dir="rtl"` ל-he/ar. **רק** logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`). כלל ESLint שאוסר `ml-` / `mr-` / `left-` / `right-`.
- מספרים / תאריכים / מטבע / יחידות דרך `Intl` בלבד. מתג מטרי / אימפריאלי.
- `npm run i18n:check` — משווה כל קובץ ל-`he.json`, נכשל על מפתח חסר.
- שמות מקומות: "מוזיאון הפראדו / Museo del Prado" תמיד יחד.

---

## 8. Milestones — סדר בנייה ותנאי סיום לכל אחד

כל milestone נגמר במצב: `npm run dev` רץ, `npm run build` נקי, `npm run lint` נקי, `npm test` עובר, אין שגיאות בקונסול. branch נפרד לכל אחד. אחרי כל אחד — סיכום קצר + עצירה לאישור.

| # | שם | מה נבנה | תנאי סיום |
|---|---|---|---|
| 1 | **תשתית** | Next 15 + TS strict + Tailwind + shadcn + next-intl (he+en) + RTL + dark mode + layout + ניווט + Serwist בסיסי + git init | דף נחיתה בעברית / אנגלית, מתחלף RTL/LTR, dark mode, deploy ראשון ל-Vercel (אם יש חשבון) |
| 2 | **מודל נתונים** | סכימת Prisma מלאה, `countries.json`, seed ל-3 יעדי דמו (~40–60 POIs לכל יעד עם קואורדינטות אמיתיות ושעות פתיחה מאומתות ידנית ככל האפשר) | `npm run db:seed` עובד, דף `/know-before/[country]` מציג נתוני מדינה |
| 3 | **Wizard** | 10 שלבים, Zod, progress bar, אחורה, שמירת draft ב-localStorage, מצב אורח, בחירת מדינות עם חיפוש בשם מקומי / אנגלי / עברי | אפשר לעבור את כל השאלון בטלפון ולראות סיכום. Playwright test בסיסי |
| 4 | **מנוע התכנון** | כל ה-pipeline בסעיף 5 + `validate` + 4 תרחישי בדיקה + property tests על תקציבים | `npm test` עם 40+ בדיקות יחידה ירוקות. אף תוכנית לא עוברת validate עם errors |
| 5 | **תצוגת התוכנית** | timeline, מפה (MapLibre), לוח שנה, רשימה — מסונכרנים. גרירה בין ימים, החלף פעילות, עמוס / קל מדי, נעילה 📌, בנה מחדש. מצב "עכשיו" | עורכים תוכנית בטלפון ובדסקטופ, ב-RTL, בלי שגיאות |
| 6 | **אינטגרציות** | Overpass, OSRM, Open-Meteo, Nager.Date, מטבע, deep links למלונות / כרטיסים, באנר דמו, התראות חכמות | האפליקציה עובדת בלי מפתחות, ומשתפרת עם מפתחות. Zod על כל תשובה |
| 7 | **ייצוא, שיתוף, PWA, אופליין** | PDF, ICS, GPX/KML, קישור שיתוף read-only / edit, התקנה למסך הבית, תוכנית + אריחים אופליין, תקציב מוערך, רשימת ציוד, צ'ק-ליסט | מתקינים למסך הבית, מכבים Wi-Fi, התוכנית והמפה עובדות |
| 8a | **שפות וליטוש** | 12 שפות (מתורגמות על ידי Claude, דורשות ביקורת דובר שפת אם), ערבית RTL, גופנים ל-CJK/דוונגרי, מתג ק"מ/מייל, בדיקות Playwright לכל שפה, מדידת Lighthouse ראשונה | כל 12 השפות עוברות `i18n:check` ו-e2e, RTL בערבית מאומת |
| 8b | **חשבונות** | Auth.js v5 (magic link, Google כשיש מפתחות) + מיגרציית אורח לחשבון + סנכרון בין מכשירים, פרופיל מטייל שממלא את השאלון, ארכיון "כבר ביקרתי", יומן טיול, גלריית תוכניות מוכנות | כניסה בלי אף מפתח (קישור דמו על המסך), טיול אורח עובר לחשבון אוטומטית, e2e לכל הזרימה |
| 8c | **שיתוף פעולה וליטוש** | תכנון משותף (הזמנות, הצבעות, הערות), צ'אט AI לעריכת התוכנית (דורש מפתח Anthropic), Lighthouse 90+ בביצועים | כל תנאי ה-Definition of Done במסמך המקור |
| 9 | **הכנסות וניווט** (בקשת טל, 2026-09-05) | קישורי מלונות/טיסות/רכב שנפתחים על העיר והתאריכים, תשתית לכל תוכניות השותפים + מדריך הרשמה, הסבר על כל אתר ליד הקישורים ובדף הגילוי, ניווט יומי ב-Google Maps, מסלולים על רחובות אמיתיים במפה | e2e שבודק את הקישורים העמוקים, רכב, ההסברים, קישור הניווט והמסלול האמיתי |
| 13 | **פריסה** (2026-09-06) | Vercel + Neon (PostgreSQL), `vercel.json` עם בנייה שמריצה `prisma db push` + seed + build, מדריך צעד-צעד `docs/deploy.md` | האתר עולה מכתובת ציבורית, תכנון אורח וקישורי שיתוף עובדים שם |
| 12 | **5 תחומי עניין, אטרקציות, עונתיות, 65+ ומסעדה ברשימה** (בקשת טל, 2026-09-05) | דירוג 5 תחומי עניין, תחום "אטרקציות", "מה קורה בתקופה שלכם" (קובץ מאוצר עם מקורות), הנחות לגיל 65+ (קובץ מאוצר), זיהוי סוג המקום מ-OSM לרשימת החובה ושיבוץ מסעדה בזמן ארוחה, בלי להפיל מקום מהרשימה בעריכות | בדיקות יחידה לחלונות תאריכים, לסיווג, למסעדה בצהריים ול"קל מדי"; e2e עם מסעדה חופשית, בן 65+ ותאריכי יוני |
| 11 | **רשימת חובה, מסעדות וערבים** (בקשת טל, 2026-09-05) | שלב "חובה לבקר" בתחילת השאלון (השלמה מהמאגר או טקסט חופשי שמאותר בבנייה), מסעדות ליד כל ארוחה מ-OpenStreetMap, בלוק ערב לכל יום לפי סגנון (רגוע/תרבות/חיי לילה/בלי) עם אירועים אמיתיים כשיש מפתח Ticketmaster וקישורי חיפוש לתאריך | e2e שמוסיף לרשימה, בונה תוכנית ובודק שהמקומות נכנסו, שיש מסעדות ליד הארוחה ושיש בלוק ערב |
| 10 | **תיאור לכל אתר** (בקשת טל, 2026-09-05) | שורת הסבר (משפט-שניים) ליד כל אטרקציה בתוכנית, מוויקיפדיה/ויקידאטה בשפת הממשק, בלי טקסט מומצא; מילוי אוטומטי גם לתוכניות ישנות | e2e שבודק שכרטיסי אטרקציה מציגים תיאור עם קישור למקור, גם בתוכנית מהגלריה |

**הערה על סדר:** הרשמה (Auth) הוזזה ל-milestone 8 כי מצב אורח מכסה את כל הפיצ'רים עד אז, וכי היא דורשת מפתחות חיצוניים.

---

## 9. Assumptions — החלטות שקיבלתי בלי לשאול

1. **מיקום הפרויקט:** התיקייה `Claude Code` לא ריקה (יש בה פרויקט ההגדה), לכן הפרויקט נבנה ב-`Claude Code/triplan/`. שם יהיה ה-git repo.
2. **שפת הקוד:** קוד, הערות, commits ו-README באנגלית (סטנדרט, נוח ל-Vercel ולכלים). הממשק בעברית ברירת מחדל. `PLAN.md` וסיכומי milestones בעברית.
3. **Locale ברירת מחדל:** `he`. URL בלי locale מפנה ל-`/he`.
4. **מטבע ברירת מחדל:** ILS. יחידות: מטרי.
5. **`next-pwa` → `@serwist/next`** (ראה טבלה בסעיף 2).
6. **בלי Prisma enums** (String + Zod), כדי ש-SQLite ו-Postgres יתנהגו זהה.
7. **Auth.js v5** במקום NextAuth v4 — זו הגרסה הנוכחית של אותה ספרייה.
8. **Tailwind v4** — הגרסה שמגיעה עם `create-next-app` היום. logical properties נתמכים.
9. **ניתוב במצב דמו:** בלי OSRM, זמן נסיעה = מרחק אווירי × 1.3 חלקי מהירות לפי אמצעי (הליכה 4.5 קמ"ש, אופניים 14, רכב עירוני 30, בין-עירוני 70, תח"צ 20). מסומן `estimated: true`.
10. **אשכולות:** DBSCAN (לא k-means) כי לא צריך לדעת מראש כמה אשכולות, ומתמודד טוב עם POIs מבודדים.
11. **שעות פתיחה:** נשמרות בפורמט OSM `opening_hours` ומפוענחות בספריית `opening_hours` (JS). POI בלי שעות → `unverified`, מותר לשבץ אבל עם אזהרה.
12. **"לדעת לפני הטיול":** מוצגים **רק** שדות שיש להם מקור (מטבע, שפות, צד נהיגה, חיוג, שקע / מתח, אזור זמן). ויזה / חיסונים / בטיחות / כשרות → קישורים לאתרים רשמיים (משרד החוץ, WHO) ולא טקסט שאני מנסח. **סיבה:** כלל "אל תמציא נתונים".
13. **תרגומים ל-12 שפות:** ייכתבו על ידי, באיכות "מכונה טובה". עברית ואנגלית ייבדקו בקפידה; השאר יסומנו ב-README כ"דורשים בדיקת דובר שפה".
14. **תכנון משותף:** ללא real-time (בלי WebSockets) בגרסה ראשונה — רענון / polling. הצבעות והערות נשמרות ב-DB.
15. **צ'אט AI:** מודל `claude-sonnet-5` (יחס מחיר / איכות), structured output לרשימת פעולות (`add_day_theme`, `remove_category`, `swap`, ...) שעוברות דרך אותן פונקציות עריכה טהורות. אף פעם לא כותב ישירות על ה-Itinerary.
16. **תמונות יעדים:** Wikimedia Commons עם ייחוס, או placeholder מעוצב בקוד — לא תמונות של POIs ספציפיים שלא אומתו.
17. **גופן:** Rubik (תמיכה עברית + לטינית + קירילית מלאה; Heebo חסר קירילית).
18. **Package manager:** npm (מותקן; pnpm לא).
19. **גרסת Next:** 15.5 (האחרונה בסדרת 15), כפי שביקש המסמך. Next 16 קיים אבל לא נדרש; שדרוג אפשרי בהמשך.
20. **אנימציות כניסה:** ב-CSS (tw-animate-css) ולא ב-Framer Motion, כדי שהתוכן ייראה גם לפני שה-JavaScript נטען. Framer Motion שמור למעברים בין שלבי ה-Wizard.
21. **רכיבי shadcn (`src/components/ui/`)** פטורים מכלל ה-ESLint של RTL: הם קוד ספרייה, ו-Sheet מחשב צד פיזי מכיוון הטקסט בזמן ריצה.
22. **REST Countries הוחלף:** ה-API הישן נסגר ודורש היום מפתח בתשלום. במקומו: הדאטהסט הפתוח שעליו הוא נבנה (`mledoze/countries`, רישיון ODbL) + Wikidata (שמות בעברית, צד נהיגה, אזורי זמן). התוצאה שמורה ב-`data/countries.json` (250 מדינות, 249 עם שם עברי) ולא דורשת רשת בזמן ריצה.
23. **Prisma 6** (לא 7): גרסה 7 שינתה את מבנה הקונפיגורציה ודורשת driver adapters; 6 פשוטה ומתועדת היטב. ב-SQLite אין טיפוס Json, לכן שדות מובנים נשמרים כ-String עם JSON ומאומתים ב-Zod (מסומנים `/// JSON:<Type>` בסכימה).
24. **דאטה של POIs נבנה בשני שלבים:** רשימה ערוכה ידנית (`scripts/pois/*.ts`: שמות בשלוש שפות, קטגוריה, תגיות, iconicity, זמן ביקור, מחיר) + אימות מול OpenStreetMap דרך Nominatim (`scripts/build-pois.ts`: קואורדינטות מדויקות, שעות פתיחה, נגישות, אתר, Wikidata). `dataQuality`: verified = נמצא ב-OSM עם שעות; partial = נמצא בלי שעות; unverified = לא נמצא (קואורדינטות משוערות).
26. **טיוטת השאלון** נשמרת ב-localStorage דרך zustand/persist (מפתח `triplan:wizard-draft`), וטיולי אורח ב-`triplan:guest-trips`. אין DB בצד הלקוח עד ההרשמה (milestone 8).
27. **מדינות שאינן יעדי דמו** מוצגות בשאלון עם תווית "בבנייה" ואי אפשר לבחור אותן, לפי ההחלטה בשאלה 2. ההגבלה יורדת ב-milestone 6.
28. **בדיקות Playwright** רצות מול `next dev` עם worker אחד: שרת הפיתוח מקמפל דפים בעצלות, ושני דפדפנים במקביל גרמו ל-timeouts מזויפים.
29. **המנוע דטרמיניסטי וללא רשת:** מזג אוויר וחגים נכנסים כפרמטרים אופציונליים (`weather`, `holidays`). זמני נסיעה משוערים בקו אווירי × 1.3 עם מהירויות לפי אמצעי (`estimated: true`); OSRM יחליף אותם ב-milestone 6 באותו interface.
30. **שעות פתיחה חסרות = "כנראה פתוח" עם דגל**, לא "סגור": אחרת רוב העולם היה ריק. אתר שסגור בתאריך נופל מהתוכנית ומופיע באזהרה.
31. **יעד קטן וטיול ארוך:** המנוע מפזר את האטרקציות על פני הימים (קיבולת יומית מוקטנת) במקום למלא את הימים הראשונים ולהשאיר את השאר ריקים; אם בכל זאת נגמרו, אזהרת `few_places_left`.
32. **הסברים ואזהרות הם קודים מובנים** (`reasons[].code` + params), והממשק מתרגם. זה מה שמאפשר 12 שפות בלי לגעת במנוע.
33. **עוצמת יום** נמדדת בעיקר לפי ק"מ הליכה ביחס לתקציב (לא לפי מספר אטרקציות); יום עם הרבה זמן במקומות אבל מעט הליכה הוא "בינוני".
34. **עריכה דרך API ולא בדפדפן:** פעולות העריכה רצות בשרת (`/api/plan/edit`) עם כל מאגר האטרקציות; הלקוח שולח את התוכנית הנוכחית ומקבל חדשה. שומר את החבילה של הדפדפן קטנה (ספריית שעות הפתיחה כבדה) ונותן ל"קל מדי"/"בנה מחדש" גישה לכל המאגר. עריכה אופליין לא נתמכת; צפייה אופליין כן (milestone 7).
35. **מפה:** אריחי וקטור של OpenFreeMap (חינם, בלי מפתח, סגנון liberty/fiord לבהיר/כהה). המסלול היומי מצויר בקווים ישרים עד שיהיה ניתוב אמיתי.
36. **ה-worker של MapLibre** (שמפענח אריחי מפה) מוגש כקובץ סטטי מ-`public/maplibre/` (מועתק ב-`postinstall`), כי Turbopack לא מצא אותו כמודול. בלי זה המפה מציגה רק רקע.
37. **בדיקת המפה** נעשית ב-Playwright: צילום הקנבס ובדיקה שיש בו מגוון צבעים (אריחים אמיתיים), כי חלונית הדפדפן של Claude מוסתרת ולא מריצה את לולאת הרינדור של WebGL.
38. **REST Countries → הוחלף (ראה 22); Valhalla נבדק ונדחה לטובת OSRM** של FOSSGIS (`routing.openstreetmap.de`), שיש לו פרופילי הליכה/אופניים/רכב ו-table API. תחבורה ציבורית נשארת משוערת (אין שרת חינמי לזה). הניתוב האמיתי מוחל אחרי בניית התוכנית ("refine"): הסדר נשמר, רק הזמנים והמרחקים מתעדכנים, וכל leg מסומן `estimated: false`.
39. **מזג אוויר לתאריך רחוק** (מעבר ל-16 יום) = אותם תאריכים בשנה שעברה מארכיון Open-Meteo, מסומן "שנה שעברה" ולא "תחזית". ההסתברות לגשם מוגבלת ל-60% כדי שלא תיראה כתחזית.
40. **מדינות ללא seed:** המשתמש חייב לבחור עיר (Nominatim); האטרקציות נמשכות מ-Overpass לפי תיבת גבול מוגבלת (~25 ק"מ), מסווגות לקטגוריות שלנו לפי תגי OSM, `iconicity` לפי מספר מהדורות הוויקיפדיה של הפריט ב-Wikidata (sitelinks: 0 → 0.3, ~40 → 0.86, 150+ → 1), ומאותה קריאה ל-Wikidata מגיעים גם שמות בעברית ובעוד 8 שפות. לוחות זיכרון (`historic=memorial`) מסוננים. `dataQuality` verified רק כשיש שעות פתיחה. גרסת האלגוריתם נשמרת ב-`Place.sourceVersion` כדי שה-cache יתחדש כשהוא משתנה. נשמרות ב-DB (Place, source=osm) ל-30 יום. הממשק מסמן "מקור: OpenStreetMap, לא נבדק ידנית".
41. **קישורי שותפים:** בלי IDs הקישורים הם חיפוש רגיל ומסומנים כלא-שותפים; עם ID ב-env מתווספת התווית "קישור שותפים" ו-`rel="sponsored"`. חנויות: Booking, Hotels.com, Agoda, Hostelworld (להוסטל/קמפינג), GetYourGuide, Tiqets, Viator, Klook, Kiwi, Skyscanner.
42. **ייצוא בצד הלקוח:** ICS/GPX/KML נבנים בדפדפן מתוך התוכנית השמורה (בלי שרת). PDF = דף הדפסה ייעודי עם `@media print` ו"שמור כ-PDF" של הדפדפן, במקום ספריית PDF כבדה.
43. **שיתוף:** צילום מצב של התוכנית נשמר כשורת Trip בלי בעלים עם token אקראי. עריכה דרך הקישור (אם הופעלה) שומרת גרסה חדשה לאותו token; בעל הטיול מעדכן דרך כפתור "עדכן את הקישור". עד ההרשמה (milestone 8) ה-token הוא ההרשאה.
44. **אופליין:** Serwist עם runtime caching (דפים network-first עם fallback, אריחי OpenFreeMap cache-first עד 6000 אריחים). "הורד למצב אופליין" ממלא את אותו cache באריחי zoom 12–14 סביב תחנות כל יום. עובד רק ב-build ייצור (ב-dev אין service worker), ולכן נבדק בסקריפט Playwright מול `next start`.
44b. **אימות אופליין** (`npm run verify:offline` מול build ייצור): דף הטיול, התוכנית והמפה נטענים בלי רשת אחרי "הורד למצב אופליין" (39 אריחים לטיול של 4 ימים בליסבון); דף שלא בוקר מציג את דף האופליין. גופני המפה (glyphs) נשמרים רק לטווחים שכבר הוצגו אונליין, לכן ייתכן שתוויות מסוימות יחסרו אופליין.
45. **תקציב:** היוריסטיקה גלויה (מחיר לילה לפי סוג לינה, אוכל לפי רמה, כרטיסים לפי priceLevel, מדד יוקר לפי מדינה) בשקלים דרך שער האמת. מסומן "אומדן גס" ולא כולל טיסות.
46. **12 שפות:** he, en, ar, ru, es, fr, de, it, pt, zh-CN, ja, hi. עשר השפות החדשות תורגמו על ידי Claude מתוך `en.json` (651 מחרוזות כל אחת) עם כללי ריבוי של ICU לכל שפה (רוסית: one/few/many, ערבית: one/two/other, סינית/יפנית: other בלבד). **זה תרגום מכונה איכותי אך לא מבוקר** — לפני השקה לקהל דובר שפה, דובר שפת אם צריך לעבור על הקובץ. שמות מדינות מגיעים מ-Wikidata רק בעברית ובאנגלית; בשאר השפות מוצג השם האנגלי + השם המקומי. הערות טיפים ב"לדעת לפני הטיול" קיימות בעברית ובאנגלית בלבד, ושאר השפות נופלות לאנגלית.
47. **גופנים:** Rubik מכסה עברית, לטינית, ערבית וקירילית (נטען כ-4 subsets). לסינית, יפנית והינדי אין גופן מוטמע — הדפדפן נופל לגופני המערכת (Noto Sans CJK / PingFang / Yu Gothic / Nirmala UI) שמוגדרים ב-`globals.css`. זה חוסך ~10MB של גופנים ומספיק לתצוגה תקינה בכל מערכת הפעלה מודרנית.
48. **יחידות מרחק:** מתג ק"מ/מייל בתפריט השפה, נשמר ב-localStorage (`triplan:units`), בלתי תלוי בשפה (ישראלי שקורא אנגלית עדיין רוצה ק"מ). ברירת המחדל מטרי בכל השפות. המנוע והייצוא (GPX/KML) נשארים במטרים; ההמרה היא רק בתצוגה.
49. **כניסה בלי מפתחות:** Auth.js דורש שירות מייל לקישור כניסה. בלי `AUTH_RESEND_KEY` הקישור נשמר בזיכרון השרת ומוצג על המסך בדף הכניסה ("מצב דמו"). זה מאפשר לכל אחד להיכנס כל כתובת, ולכן פעיל רק מחוץ ל-production או עם `AUTH_DEMO_LOGIN=true` במפורש. בפריסה אמיתית מגדירים Resend (חינמי עד 3,000 מיילים בחודש) ואופציונלית Google OAuth. `AUTH_SECRET` חובה ב-production; בפיתוח יש ערך קבוע.
50. **מודל הסנכרון:** localStorage נשאר מקור האמת של ה-UI (כל התצוגות קוראות ממנו, ולכן הכול עובד אופליין ולאורחים). כשמחוברים, `TripSync` בשכבת ה-layout מעלה כל שינוי (debounce 1.5 שניות) ל-`PUT /api/trips/:id`, ובכניסה מבצע `POST /api/trips` לכל טיולי האורח ואז `GET` וממזג לפי `updatedAt` (הגרסה החדשה מנצחת). הטיול נשמר בשורת Trip באותו מבנה JSON כמו בדפדפן, כך שהמיגרציה היא העלאה פשוטה. אין real-time; עריכה בו-זמנית משני מכשירים מסתיימת ב"האחרון מנצח". מודל TripMember/הצבעות ממתין ל-8c.
51. **פרופיל:** `TravelerProfile.defaults` הוא תת-קבוצה של TripPreferences (מטיילים, קצב, נגישות, תחבורה, תחומי עניין, תקציב, לינה). דף הפרופיל משתמש באותם קומפוננטות של שלבי השאלון, כך שהוא נראה בדיוק כמו השאלון שהוא ממלא. שאלון חדש (טיוטה ריקה) מתחיל מהפרופיל + רשימת "כבר ביקרתי". אורחים מקבלים את אותו פרופיל ב-localStorage (`triplan:profile`) בלי חשבון.
52. **"כבר ביקרתי":** מוציא את האטרקציה מהתוכנית הנוכחית (פעולת `remove` הרגילה), מוסיף אותה ל-`preferences.alreadySeen` של הטיול (בנייה מחדש מדלגת עליה) ולארכיון בפרופיל (טיולים הבאים מדלגים). אטרקציות מ-OSM שלא בטבלת Place נוצרות בה מהצילום שבתוכנית, כדי ש-VisitedPlace יוכל להצביע עליהן.
53. **גלריה:** 4 תוכניות שנבנו עם המנוע האמיתי (OSRM, מזג אוויר) לתאריך קבוע באביב ונשמרו כ-JSON ב-`data/templates/` (~60KB כל אחת, נטענות רק בלחיצה "העתק"). ההעתקה מזיזה את התאריכים לאותו יום בשבוע לפחות 4 שבועות קדימה (כדי ששעות הפתיחה יישארו תקפות) ומוחקת מזג אוויר וחגים ישנים; הודעה בגלריה מציעה "בנה מחדש". תוכניות שמשתמשים מפרסמים לגלריה (Trip.isTemplate) נשארות ל-8c.
54. **יומן:** טקסט ודירוג 1–5 לכל יום + סיכום, בתוך מסמך הטיול (`journal`). אין תמונות (דורש אחסון קבצים בתשלום). היומן פרטי ולא נכלל בצילום שיוצא בקישור שיתוף.
55. **תכנון משותף (8c):** בלי real-time. חבר מצטרף דרך קישור הזמנה (`Trip.inviteToken`, תפקיד קבוע לקישור: עורך או צופה; הבעלים יכול להחליף או לבטל). הטיול המשותף נמשך ל-localStorage של החבר עם `membership` (תפקיד + שם הבעלים), ודף הטיול מושך גרסה חדשה וגם הצבעות/הערות כל 30 שניות. עריכה בו-זמנית: השרת דוחה שמירה ישנה יותר ("stale") והלקוח מושך את החדשה, כלומר "האחרון מנצח" בלי מיזוג. הצבעות (`Vote`) והערות (`Comment`) הן טבלאות משלהן ומצביעות על `activityId` שבתוך ה-JSON של התוכנית; אחרי "בנה מחדש" מזהי פעילות עשויים להתחלף וההצבעות עליהן נעלמות. היומן נשמר רק אצל הבעלים.
56. **צ'אט AI (8c):** המודל לא נוגע בתוכנית. הוא מקבל תיאור דחוס (`compactPlan`: ימים, פעילויות עם מזהים ושעות, עד 25 אטרקציות שלא שובצו, ~60 בייט לפעילות) ומחזיר דרך tool-use רשימת `EditOp` + תשובה. השרת מסנן פעולות שמצביעות על מזהים לא קיימים, והלקוח מריץ אותן אחת-אחת דרך `/api/plan/edit` (אותו קוד כמו הכפתורים, כולל ניתוב אמיתי ובדיקות). מודל ברירת מחדל `claude-sonnet-5`, ניתן לשינוי ב-`ANTHROPIC_MODEL`. בלי `ANTHROPIC_API_KEY` ה-API מחזיר 503 והטאב מסביר. **לא נבדק מול ה-API האמיתי** (אין מפתח); נבדקו הדחיסה (בדיקות יחידה) ומצב "בלי מפתח" (e2e).
57. **ביצועים (8c), מה שנמצא ותוקן:** (א) `import { Slot } from "radix-ui"` משך את כל חבילת radix (160KB) לכל דף, כי החבילה המאוחדת מייצאת namespaces ו-webpack לא מנער אותם; עברנו ל-`@radix-ui/react-*` פרטניים. (ב) Framer Motion (40KB) שימש רק למעבר בין שלבי השאלון והוחלף ב-keyframe CSS. (ג) כל קטלוג ההודעות (50KB) נשלח לכל דף; עכשיו ה-layout שולח רק את מרחבי השמות של השלד ו-`<PageMessages>` מוסיף לכל דף את שלו. (ד) דגלים מ-flagcdn.com (בקשה חיצונית לכל דגל, CLS) הוחלפו בקבצים מקומיים בתיבה בגודל קבוע. (ה) `Link` של Next ביצע prefetch ל-4 דפי ניווט מיד בטעינה; בוטל לניווט. (ו) **באג גלישה אופקית בטלפון** (קיים מאז milestone 3, נתפס עכשיו במדידת CLS): grid בלי `grid-cols-1` במובייל מקבל עמודה אחת ברוחב max-content, וכרטיסי מדינות עם טקסט `truncate` הרחיבו אותה ל-480px; הדף נגלל הצידה ב-RTL. תוקן בכל ה-grids (`grid grid-cols-1 ... sm:grid-cols-2`), ונוספה בדיקת e2e שנכשלת על כל גלישה אופקית בכל 12 השפות. (`content-visibility:auto` שנוסה על השורות הוסר גם הוא.) (ז) אינדקס 250 המדינות מרונדר כמחרוזת HTML בשרת עם 24 שורות גלויות ו"הצג הכל"; החיפוש מסנן DOM בלי hydration.
58. **מה שנשאר בביצועים:** ~1 שנייה של הרצת JS בכל דף היא ה-hydration של React + Next עצמם במכשיר מדומה איטי פי 4; זו עלות המסגרת ולא של הקוד שלנו. במחשב הזה המדידה רועשת (±5 נקודות בין ריצות) והשרת המקומי הוא HTTP/1.1. בפריסה אמיתית (Vercel/CDN, HTTP/2, דחיסת brotli) הציונים בדרך כלל גבוהים ב-5–10 נקודות. הדרך היחידה לעבור 90 בשאלון באופן יציב היא לצמצם עוד את ה-JS שמתבצע בטעינה (למשל לטעון את רשימת 250 המדינות מ-JSON סטטי במקום כ-props), וזה עבודה למילסטון תחזוקה.
25. **"לדעת לפני הטיול"** עובד לכל 250 המדינות (עובדות בסיסיות) ומציג מידע מעשי מורחב (חשמל, חירום, טיפים, מי ברז) רק ל-3 יעדי הדמו, מקובץ `data/country-extras.json` שכל רשומה בו מציינת מקור.
59. **קישורי הזמנה (9):** כל קישור הוא deep link לחיפוש באתר השותף עם העיר (בשם האנגלי, כי החיפוש של האתרים לא מבין עברית), התאריכים, מספר המבוגרים וגילאי הילדים. נבדק בפועל מול האתרים (2026-09-05): Booking מקבל `ss=Rome, Italy`; Agoda **לא** מקבל חיפוש טקסטואלי (מפנה לדף הבית) ולכן הקישור הוא דף העיר `agoda.com/city/rome-it.html` עם התאריכים; Skyscanner מקבל **רק קודי שדות תעופה** (`/flights/tlv/fco/261017/261024/`), לכן נוסף מאגר OurAirports (`data/airports.json`, 3,244 שדות עם טיסות סדירות, `npm run data:airports`): היעד מקבל את השדה הגדול הקרוב (עד 150 ק"מ) ועיר המוצא מזוהה לפי שם; בלי שני הקודים Skyscanner לא מוצג ו-Kiwi (שמבין שמות) נשאר. טיסות: מעיר המוצא שהמטייל הזין בשלב התאריכים, ובלי הזנה מתל אביב לממשק העברי ("anywhere" בשאר השפות). השכרת רכב (Rentalcars, Discover Cars) מופיעה רק כשבחרו רכב בתחבורה, איסוף בעיר הראשונה והחזרה באחרונה. מבנה הכתובות של Rentalcars ו-Discover Cars נבנה לפי הכתובות הציבוריות ולא אומת מול חשבון שותף. **רענון אוטומטי:** לקישורים יש מספר גרסה (`LINKS_VERSION`); טיול שנשמר עם גרסה ישנה מקבל קישורים חדשים בפתיחה הבאה דרך `POST /api/plan/links` (בלי לתכנן מחדש), כך שתיקוני פורמט מגיעים גם לטיולים קיימים ולגלריה.
60. **תוכניות שותפים (9):** אי אפשר להירשם בשם טל; הקוד מוכן לכל 12 האתרים. לשישה יש משתנה ייעודי, ולכולם יש `AFFILIATE_QUERY_<אתר>` שמקבל את מחרוזת המעקב כפי שמחולל הקישורים של האתר מפיק. `docs/affiliates.md` (עברית) מפרט היכן נרשמים ומה מדביקים. דף `/disclosure` מציג לכל אתר אם הקישור שלו פעיל כשותף או רגיל, לפי משתני הסביבה בפועל.
61. **הסבר על האתרים (9):** משפט אחד לכל אתר ב-12 השפות (`plan.links.about.*`), מוצג בתפריט מתקפל "מה האתרים האלה?" מתחת לקישורים, ב-title של כל קישור, ובדף הגילוי בקבוצות (לינה, טיסות, רכב, כרטיסים).
62. **ניווט (9):** (א) לכל יום כפתור "נווטו את היום ב-Google Maps": כתובת Directions עם המלון כמוצא וכל התחנות לפי הסדר כ-waypoints (Google מגביל ל-9 תחנות ביניים; מעבר לזה מוצגות הראשונות והמשתמש מקבל הודעה), מצב נסיעה לפי רוב הקטעים ביום. (ב) המפה שלנו: אחרי ציור הקווים הישרים (מיידי, עובד אופליין) נשלחת בקשה ל-`POST /api/route` שמחזירה גיאומטריה של OSRM (רגל/אופניים/רכב) והקו הופך לרציף על הרחובות, עם מקרא "מסלול היום על רחובות אמיתיים". תחבורה ציבורית אין ב-OSRM, אז ימים כאלה מקבלים גיאומטריית הליכה. אם שרת ה-OSRM הציבורי לא עונה נשארים הקווים הישרים.
63. **תיאור לכל אתר (10):** הטקסט לעולם לא נכתב על ידי מודל. לכל מקום עם מזהה Wikidata נלקח פתיח הערך בוויקיפדיה בשפת הממשק (REST `page/summary`, CC BY-SA, עם קישור "(ויקיפדיה)" לערך), ואם אין ערך בשפה הזו — התיאור הקצר מוויקידאטה; אם אין גם זה מוצגת הקטגוריה בלבד (`plan.categories.*`). הפתיח נחתך ל-1–2 משפטים (עד 280 תווים, בלי סוגריים של הגייה). נשמר ב-`summary` (מפה שפה→{טקסט, קישור}) על המקום: בקובצי ה-seed לעברית ואנגלית (`npm run data:summaries`), בעמודת `Place.summary` ב-DB, ובצילום המקומות שבתוך התוכנית השמורה. מילוי על פי דרישה: ה-planner מבקש את שפת הממשק + אנגלית בבנייה/עריכה, ודף הטיול שולח `POST /api/places/summaries` למקומות שעדיין חסרים (תוכניות ישנות, גלריה, החלפת שפה). ויקימדיה מגבילה קצב (429): 50 פריטי ויקידאטה לבקשה, ערכי ויקיפדיה בזה אחר זה עם השהיה ו-backoff; לכן מילוי ראשון של תוכנית עם הרבה מקומות חדשים לוקח כמה שניות אחרי שהדף כבר מוצג. 4 תבניות הגלריה לא נבנו מחדש — הן מתמלאות בפתיחה.
65. **רשימת חובה (11):** שלב שני בשאלון, אופציונלי, עד 20 מקומות. ביעדי הדמו יש השלמה אוטומטית מהמאגר (`GET /api/places/suggest`, לפי שם בכל השפות); בשאר המדינות (ובכל טקסט חופשי) השם נשמר וכשבונים את התוכנית הוא מאותר: קודם התאמת שם למאגר של הטיול, אחרת חיפוש Nominatim בתוך העיר הראשונה (נוצר מקום `unverified` עם `source: "user"`, שעה ביקור, `iconicity 0.8`). מקום ברשימה מקבל +1 בניקוד (מעל כל מקום רגיל, שהניקוד שלו 0–1) ועוקף את המסננים הרכים (כבר ראיתי, מחיר, ילדים), לא את שעות הפתיחה. אם לא נכנס לאף יום או לא אותר — אזהרה בתוכנית עם השם, לא השמטה שקטה. הביקור מסומן ב-reason `must_visit` ("ברשימת החובה שלכם"). שלושה שינויים במנוע היו נחוצים כדי שהניקוד באמת יתורגם לשיבוץ: (א) `assign.ts`: ביום מלא, אשכול שמכיל מקום מהרשימה נבחר לפני דירוג הערך (אחרת אשכול קטן ורחוק עם מקום אחד לא זוכה ביום לעולם); (ב) `schedule.ts`: מקומות מהרשימה נכנסים ראשונים בסדר הביקורים, לפני מסלול ה-TSP (אחרת מקום רחוק בקצה האשכול מגיע אחרון ונשאר בחוץ כשתקציב היום נגמר); (ג) `index.ts`: מקום מהרשימה שנשאר בחוץ ביום אחד חוזר כמועמד ביום הבא באותה עיר.
66. **מסעדות ליד כל ארוחה (11):** בקשת Overpass אחת לכל תוכנית (`src/lib/providers/nearby.ts`): מסעדות/בתי קפה ברדיוס 500 מ' מהתחנה שלפני כל ארוחת צהריים, וברדיוס 900 מ' מהמלון לארוחת ערב. אין דירוגים ב-OSM, לכן הדירוג הוא לפי שלמות הרשומה (אתר, שעות, מטבח, Wikidata) ואז מרחק, עד 6, עם מגוון סוגים. ליד כל רשימה קישור לחיפוש ב-Google Maps (דירוגים שאין לנו) והערה שהמקור OSM ולא נבדק. מזון מהיר רק לתקציב "חסכוני". **בחירה שלא נעשתה:** אין ספק מסעדות בתשלום (Google Places, Yelp) — עולה כסף ומחייב מפתח; אפשר להוסיף כספק מאחורי אותו interface.
67. **ערבים (11):** שדה `evening` בהעדפות (רגוע / תרבות / חיי לילה / בלי ערבים; ברירת מחדל רגוע), נשאל בשלב תחומי העניין. לכל יום (חוץ מיום היציאה) בלוק "בערב": ארוחת ערב ליד המלון, מקומות לפי הסגנון ברדיוס 1.5 ק"מ מהמלון (תצפיות/גלידה/בר יין; תיאטרון/מוזיקה חיה/קולנוע; מועדונים/ברים/קזינו), אירועים אמיתיים לתאריך דרך Ticketmaster Discovery כשיש `TICKETMASTER_API_KEY` (חינמי; **לא נבדק מול ה-API האמיתי**, אין מפתח), ובלי מפתח הודעה כנה + קישורי חיפוש לתאריך: GetYourGuide/Viator (שותפים, סיורי ערב), Eventbrite, Songkick, Ticketmaster (תרבות), Resident Advisor (חיי לילה). הקישורים נבנים באותו בונה קישורים (`eveningLinks`) ומופיעים בדף הגילוי בקבוצה "אירועים וערבים". ילדים: ה-planner כבר לא משבץ `nightlife` עם ילדים; סגנון הערב הוא בחירת המשתמש ולא מסונן.
68. **רענון לתוכניות ישנות (11):** `LINKS_VERSION` עלה ל-3 ו-`POST /api/plan/links` מחזיר גם `dining` ו-`evenings`, כך שתוכניות שמורות והגלריה מקבלות מסעדות וערבים בפתיחה הבאה בלי בנייה מחדש.
69. **5 תחומי עניין ואטרקציות (12):** הדירוג בשאלון הורחב ל-5 (משקלים 1 / 0.85 / 0.7 / 0.6 / 0.5; שלושת הראשונים כמו קודם כדי לא לשנות תוכניות קיימות). תחום עניין חדש "אטרקציות ופארקים" (תג `attractions` על גני חיות, אקווריומים, פארקי שעשועים, מגדלים וחוויות בתשלום: 21 מקומות בסיד, וב-OSM לפי הקטגוריה).
70. **"מה קורה בתקופה שלכם" (12):** אין מקור חינמי אמין לאירועים עונתיים, לכן `data/seasonal.json` הוא קובץ מאוצר (18 פריטים לשלושת יעדי הדמו: פסטיבלים, פריחה ושלכת, שווקים ותאורות, ו"שימו לב" כמו שבוע הזהב ופראגוסטו) עם חלון MM-DD (יכול לחצות שנה), עיר או מדינה, וקישור למקור הרשמי. מוצג בשלב התאריכים ומעל התוכנית, תמיד עם "התאריכים המדויקים משתנים משנה לשנה". ליעדים שאינם דמו אין פריטים; אירועים אמיתיים לתאריך מגיעים רק דרך Ticketmaster כשיש מפתח (11).
71. **הנחות 65+ (12):** `data/senior-discounts.json`: כלל לכל מדינת דמו (פורטוגל: 50% באתרים ממשלתיים; איטליה: אין הנחת 65+ מאז 2014, חינם בראשון בחודש; יפן: מתקני מחוז טוקיו בהנחה, המוזיאון הלאומי חינם מ-70) ו-17 מקומות ספציפיים, לפי אתרי המכירה הרשמיים, עם קישור למקור. מוצג רק כשיש בן 65+ בקבוצה, ותמיד עם "לאמת בקופה עם תעודה". לא נכתב שום דבר על מקום שלא נבדק.
72. **מקום שהמערכת לא מכירה ברשימת החובה (12, הדוגמה של טל: מסעדת Vapiano):** עד עכשיו כל מקום חופשי נהיה "אתר מפורסם" לשעה, בבוקר. עכשיו ה"סריקה" היא: Nominatim מחזיר class/type (למשל amenity/restaurant) ומהם נגזרים הקטגוריה, משך הביקור, פנים/חוץ והתגים (`classifyOsmKind`); שעות פתיחה ואתר מ-extratags; ובלי מזהה Wikidata נשלף תיאור קצר מחיפוש Wikidata ("Restaurant chain"). מסעדה מהרשימה משובצת כארוחה: הראשונה תופסת את חלון הצהריים במקום "ארוחת צהריים" גנרית (עם reason של הרשימה ושל הארוחה), השנייה ארוחת ערב מ-18:30, ומה שלא נכנס חוזר ליום הבא. "היום עמוס מדי" ו"בנה מחדש" לא מפילים יותר מקום מהרשימה (מתנהג כנעול). בדיקות יחידה על כל אחד מאלה.
73. **פריסה (13):** SQLite לא עובד ב-Vercel (מערכת קבצים לקריאה בלבד), ו-Prisma לא יודע להחליף ספק לפי סביבה, לכן הסכימה עברה ל-PostgreSQL בכל מקום. הפיתוח המקומי עובד מול אותו מסד Neon (מחרוזת החיבור ב-`.env`), או בלי מסד בכלל: כל הקריאות למסד עטופות ב-fallback (מטמון מקומות, תיאורים), ותכנון אורח לא נוגע במסד. מה שכן דורש מסד: קישורי שיתוף, חשבונות, תכנון משותף. הבנייה ב-Vercel מריצה `prisma db push --accept-data-loss` ו-`db:seed` (upsert, אידמפוטנטי, ~30 שניות) בכל פריסה. הסיכון: שינוי סכימה שמוחק עמודות יעבור בלי שאלה; לפני שינוי כזה מגבים ב-Neon. `AUTH_DEMO_LOGIN` אסור באתר חי (כניסה בשם כל מייל). branch הייצור: `main`. **תקציב זמן:** הפריסה הראשונה נכשלה ב-`/api/plan` עם timeout של 60 שניות (Vercel Hobby). התיקון: `maxDuration = 120` (Fluid compute מאפשר עד 300), ניתוב + מטבע + מסעדות רצים במקביל ב-`enrichPlan`, שני שרתי Overpass במרוץ עם timeout של 15 שניות במקום 40 בזה אחר זה, תיאורי ויקיפדיה בזמן הבנייה רק למקומות שבתוכנית ועם deadline של 12 שניות (השאר נמשך בפתיחת הטיול), וזמני כל שלב נכתבים ל-`notes` (`timing: ...`) וללוג של Vercel. מקומית: ~18 שניות בצד השרת, מהן 15 המתנה ל-Overpass כשהוא עמוס. **Overpass מ-Vercel:** כל ארבעת השרתים הציבוריים (overpass-api.de, kumi, private.coffee, osm.jp) מסרבים או לא עונים לחיבור מהשרתים של Vercel (fetch failed / timeout), גם ב-GET. לכן מסעדות ומקומות ערב ליעדי הדמו נארזים עם האפליקציה: `npm run data:venues` (מהמחשב שלי, שם Overpass עונה) שומר ב-`data/venues/{cc}.json` את 40 מקומות האוכל ו-25 מקומות הערב המלאים ביותר ברדיוס 1.6 ק"מ מכל אטרקציה מאוצרת; בזמן ריצה `src/lib/data/venues.ts` עונה מהקובץ, ו-Overpass נשאר רק לערים שאינן דמו (best effort, עם הערה ב-notes כשנכשל). מצב 2026-09-06: פורטוגל (1,187 מקומות), יפן (1,786) ואיטליה (777; רומא צפופה ו-Overpass מחזיר לה פחות תוצאות) באוויר. **שאר המדינות באתר החי:** גם האטרקציות שלהן הגיעו מ-Overpass, כלומר בלי תיקון אי אפשר היה לתכנן שם טיול בכלל. הפתרון: `src/lib/providers/nominatim-pois.ts`. Nominatim (שכן עונה מ-Vercel) תומך בחיפוש לפי קטגוריה בתוך תיבה ("[museum]", "[castle]"...) ומחזיר את אותם אובייקטים של OSM עם התגים ב-`extratags`; הם ממופים לצורת האלמנטים של Overpass ועוברים באותו סיווג. 18 שאילתות קטגוריה בקצב שנייה אחת (מדיניות השימוש) ≈ 20 שניות לעיר חדשה, פעם אחת (מטמון ב-DB). אותו דבר למסעדות ולערבים בערים שאינן דמו: עד 10 שאילתות לתוכנית (ארוחות קודם). Overpass מנוסה ראשון רק מחוץ ל-Vercel (`overpassReachable`: ב-Vercel בלי `OVERPASS_URL` פרטי מדלגים ישר ל-Nominatim, אחרת 25 שניות של המתנה סתם). מדידה באתר החי לפריז (עיר חדשה, בלי מטמון): 110 שניות לפני הדילוג, מהן 60 בהקשר (Overpass + Nominatim), 21 בהעשרה ו-29 בתיאורי ויקיפדיה שחרגו מה-deadline בגלל retries של 429; ה-deadline נאכף עכשיו גם בתוך ה-retries, ו-`maxDuration` עלה ל-180. הפעם השנייה לאותה עיר מהירה (מטמון ב-DB).
75. **ימים מלאים (בקשת טל, 2026-09-06):** בסקר של 27 תרחישים (3 יעדים × 3 רמות מאמץ × 3 אורכים) יצאו ימים עם 2–3 מקומות שנגמרו ב-13:00–15:00, בעיקר במאמץ "מעט הליכה", כי תקציב ההליכה נגמר והשלמה מהמאגר חיפשה רק ברדיוס 2.5 ק"מ. עכשיו: יום מלא נחשב מלא רק עם ≥4 מקומות (חצי יום: 2) וכשהביקור האחרון נגמר ב-90 הדקות האחרונות של היום או שהזמן הפעיל ≥85%. עד אז ממלאים מהמאגר ברדיוסים 2.5 → 4 → 6 → 10 ק"מ, עם מתיחה של תקציב הזמן ×1.3 ותקציב ההליכה ×1.5 (לא למשפחות עם תינוק/עגלה, בני 65+ או צרכי נגישות: שם ההליכה נשארת קשיחה). הוולידציה מקבלת את אותה מתיחה (מעבר לה: שגיאה; בין 1.0 ל-1.5 אזהרת "תקציב ההליכה כמעט מלא"). אחרי השינוי: כל הימים המלאים בסקר עם ≥4 מקומות ורובם נגמרים 16:00–18:00; ימי "מעט הליכה" נגמרים 15:00–17:00 בכוונה. בדיקת יחידה קבועה על זה. **שני באגים שנחשפו בדרך:** (א) שלב זמני הנסיעה האמיתיים (OSRM) תזמן כל יום מחדש עם התקציב הרגיל והשמיט מקומות שנוספו (וזו גם הסיבה ש"היום קל מדי" נראה תקוע); עכשיו תזמון מחדש מצמיד את כל הביקורים הקיימים, וביקור מוצמד שנדחק אחרי הסגירה/סוף היום נשאר במקומו עם אזהרה במקום להיעלם. (ב) "היום עמוס מדי" תזמן מחדש עם קיבולת ×0.8 ולכן הוריד שני מקומות מיום שנבנה עם המתיחה; עכשיו הוא מצמיד את השאר ומוריד בדיוק אחד.
99. **מסעדות ובילויים מ-Wikivoyage (בקשת טל, 2026-12-21, "המלצות על מסעדות ובילויים כמו Carnivore Restaurant Nairobi חלשים מאוד"):** עד עכשיו ההמלצות היו מקומות מ-OpenStreetMap בטווח 500–1,500 מ', מדורגים לפי כמה פרטים מולאו עליהם (לא לפי איכות), ובערב הייתה אותה רשימה כל יום. Carnivore קיימת ב-OSM אבל 5 ק"מ מהמרכז. עכשיו: הרשימות מגיעות קודם מ-Wikivoyage, מדריך הטיולים החופשי, שבו לכל עיר רשימת מסעדות שנבחרה ביד לפי מחיר (זול/בינוני/יוקרתי) עם תיאור קצר, ורשימת ברים ומועדונים (`scripts/world/eat.mts` → `data/eat/{cc}.json`, דרך ויקיפדיה → ויקינתונים → Wikivoyage, כולל מאמרי רובעים בערים גדולות; רק רשומות עם קואורדינטות, בלי מועדוני חשפנות, בלי רשומות שלא עודכנו מאז 2015, ובזמן ריצה בלי רשומות שהתיאור שלהן מזהיר מהן). ארוחת צהריים: עד 3 המלצות מהמדריך עד 1.5 ק"מ, ואחריהן OSM. ערב: שתי מסעדות בטווח המחיר של המטייל ואחת מטווח אחר (לרוב היוקרתית, שם נמצאים המפורסמים), רשימה אחרת בכל ערב של השהייה, עד 10 ק"מ; מקומות לערב מהמדריך לפי סגנון הערב, ואחריהם OSM בסבב בין הסוגים (לא רק בתי קפה). כפילות בין המקורות ("Hot dishes" ו-"Hot dishes restaurant") מאוחדת (`samePlace`). התיאורים באנגלית, עם קרדיט ל-Wikivoyage וקישור לעמוד (CC BY-SA). בשמורה אין חיפוש מסעדות: "הארוחות מוגשות בלודג'" ו"הערב בלודג'". LINKS_VERSION=8 כדי שטיולים קיימים יקבלו את ההמלצות החדשות.
100. **עיצוב מחדש, "שתיפול הלסת" (בקשת טל, 2026-12-22):** שפת עיצוב "שעת זהב": רקע חולי חם, דיו כחול-לילה, קורל-שקיעה כצבע הראשי ומעבר צבע קורל→ענבר לכפתורים ולהדגשות; פינות מעוגלות (radius 0.75rem) וצללים רכים. כותרות ב-Rubik (OFL, מאוחסן באתר כמו Heebo). עמוד הבית: תמונות יעדים אמיתיות (ויקיפדיה) מתחלפות על כל המסך, ב-CSS בלבד (זום איטי, ובהפחתת תנועה: תמונה אחת), כותרת ענקית, יום לדוגמה בזכוכית חלבית, מספרים (מדינות/יעדים/שפות), שלושת השלבים, פסיפס יעדים שפותח את השאלון עם היעד כבר בפנים (`/plan/destination?to=GR:athens`), הבטחות על רקע לילה ו"מוכנים לצאת לדרך?". הסרגל העליון שקוף מעל תמונת הבית ונעשה אטום בגלילה; תחתית כהה. עמוד הטיול נפתח בתמונת היעד הראשון עם הערים, התאריכים ומספר הנוסעים (`TripHero`). פסקת "מצב הפיתוח" ירדה מעמוד הבית.
101. **פרטיות, עוגיות ונגישות (בקשת טל, 2026-12-23):** Travelpayouts Drive (קוד מהדשבורד של טל, מזהה 623654) הופך קישורים לקישורי שותפים, אבל ברגע שהוא נטען הוא שם עוגייה `am_user_session` ושולח נתוני צפייה ל-`emrldtp.cc/collect`. לכן הוא נטען רק אחרי אישור בהודעת עוגיות (`consent-banner.tsx`; "לא, תודה" שווה ל"מאשר/ת", ההחלטה נשמרת במכשיר, "הגדרות עוגיות" בתחתית פותח אותה שוב, וביטול מוחק את העוגייה). `TRAVELPAYOUTS_DRIVE=false` מכבה, `=true` מדליק גם מקומית. נוספו: `/privacy` (מה נשמר במכשיר, בשרת, אצל מי, טבלת עוגיות, זכויות), `/accessibility` (הצהרת נגישות לפי ת"י 5568 / WCAG 2.1 AA, כולל מה לא נגיש ואיש קשר), "המידע שלכם" בפרופיל (מחיקת הנתונים מהמכשיר, ומחיקת חשבון דרך `DELETE /api/profile` שמוחקת את הטיולים בבעלות המשתמש ואת כל השאר ב-cascade). סריקת axe-core (`node scripts/a11y-scan.mjs [url]`): הקורל הוכהה ל-`oklch(0.54 0.185 34)` ומעבר הזהב הוכהה כך שטקסט לבן עובר 4.5:1; תוקנו `dl` בעמודי המדינות, `ol` בציר הזמן (ה-`li` הוא עכשיו האלמנט הנגרר) ו-`aria-controls` של לשוניות התצוגה. **לא נבדק:** קורא מסך אמיתי ומשתמשים עם מוגבלות; פטורים משפטיים ודרישות הסכמה לפי מדינה לא נבדקו מול עורך דין.
107. **שותפים לטיול (בקשת טל, 2026-12-26):** לוח מודעות למטיילים מחוברים בני 18 ומעלה (`/partners`). שמונה סוגי מודעות: כל הטיול, קטע (עיר/ימים), אטרקציה, חלוקת הוצאות (רכב, נהג, מונית, סיור, חדר), מפגש ערב, שבת, משפחות, ושאלה למי שנמצא שם. פרופיל שותפים (שם תצוגה, שנת לידה, מגדר, שפות, כמה מילים) עם הסכמה לכללים (`/partners/safety`). המייל לא מוצג לאף אחד. אסור טלפון, מייל או קישור בטקסט ציבורי (`hasContact`). מפרסם יכול להגביל לפי מגדר וגיל, ומי שלא מתאים/ה לא רואה את המודעה. בקשה מאושרת פותחת שיחה בתוך האתר (בדיקה כל 8 שניות, בלי שירות בתשלום). לשונית "שותפים" בדף הטיול פותחת מודעה ממולאת מראש לכל הטיול, לכל עיר, לאטרקציה מהמסלול, לרכב ולערב/שבת. "מתאים לטיולים שלי" מתאים לפי מדינה, עיר וימים חופפים. מודעה ששני אנשים דיווחו עליה מוסתרת מיד. מטייל/ת ששלושה דיווחו עליו/ה, או שניים מתוך שיחה, מושהה. מנהלים (`ADMIN_EMAILS` ב-Vercel, לא בקוד) מקבלים מייל ומחליטים ב-`/partners/admin`. חסימה הדדית. עד 10 מודעות פתוחות, ו-30 הודעות ב-10 דקות. מיילי התראה רק כשיש `AUTH_RESEND_KEY`. הקוד: `src/lib/partners/` (`rules.ts` טהור, `server.ts`), `src/app/api/partners/[[...path]]`, `src/components/partners/`. בדיקות: `tests/unit/partners/rules.test.ts`. מדיניות הפרטיות עודכנה.
108. **קישורי שותפים דרך Travelpayouts (2026-12-26):** התוכניות שאושרו ל-TripZazu (Klook, Tiqets, Aviasales, Localrent, Kiwitaxi, Welcome Pickups, Airalo) עוברות דרך `tp.media/r` עם הקישור העמוק בפרמטר `u`, ולכן העמלה נרשמת גם בלי אישור עוגיות (Drive פועל רק אחרי אישור). המזהים ב-`TRAVELPAYOUTS` ב-`src/lib/providers/affiliate.ts` (marker 828523, trs 623654, ולכל תוכנית campaign_id ו-p ממחולל הקישורים). `TRAVELPAYOUTS_LINKS=false` מכבה. בכל קבוצה הקישורים שמשלמים עמלה מוצגים ראשונים. Aviasales נפתח על הטיסות עם קודי ערים, תאריכים ונוסעים. שורות חדשות בהזמנה: הסעה משדה התעופה (העיר הראשונה) ו-eSIM (המדינה הראשונה), ו-Localrent ברכב, רק איפה שלשותף יש דף (`data/partner-pages.json` מ-`scripts/world/partner-pages.mts`; Airalo מגביל קצב). Booking, Agoda, GetYourGuide, Viator ושאר התוכניות הגדולות ייפתחו אחרי 1,000 מבקרים בחודש שלושה חודשים ברציפות. ב-Drive כובו Targeted Offers (לשונית פרסום ברקע). LINKS_VERSION 10. Economybookings לא נוסף: האתר חוסם בדיקה אוטומטית.
109. **מפת אתר ו-robots (בקשת טל, 2026-12-26):** `src/app/sitemap.ts` מפרסם 518 כתובות: הדפים הציבוריים (בית, אשף התכנון, תוכניות מוכנות, לדעת לפני הטיול ו-250 דפי מדינות, שותפים, פרטיות, נגישות, גילוי נאות) בעברית ובאנגלית בלבד, עם hreflang. עשר השפות האחרות נשארות מחוץ למפה עד שדובר/ת שפה יעבור/תעבור עליהן (סעיף 46), ואז מוסיפים אותן ל-`INDEXED_LOCALES` ב-`src/lib/site.ts`. `src/app/robots.ts` חוסם דפים אישיים (טיולים, פרופיל, כניסה, שיתוף, צ׳אט שותפים, ניהול) ואת `/api/`. כתובת הבסיס `SITE_URL` (מ-`NEXT_PUBLIC_SITE_URL`, ברירת מחדל tripzazu.vercel.app) משמשת גם כ-`metadataBase`. כשיהיה דומיין משלנו: לעדכן את `NEXT_PUBLIC_SITE_URL` ב-Vercel ולשלוח את המפה מחדש ב-Search Console.
111. **תצוגה מקדימה לקישורים וספירת כניסות (בקשת טל, 2026-12-27):** לקראת פרסום ברשתות. (1) Open Graph ו-Twitter card לכל הדפים דרך `shareMeta` (`src/lib/share-meta.ts`): דף הבית מקבל את תמונת קפדוקיה, דף מדינה ב"מידע שימושי למטייל" ודף טיול משותף מקבלים תמונה של המדינה (`countryPhoto` ב-`showcase.ts`: עיר נבחרת מדף הבית, אחר כך הבירה, אחר כך עיר הדמו הראשונה). טיול משותף מקבל גם את הכותרת "טיול ל{יעדים}". דף בלי תמונה מקבל את כרטיס הלוגו (`src/app/[locale]/opengraph-image.tsx`, הלוגו והשם בלבד). כל דף שקובע openGraph מחליף את של ההורה, ולכן `shareMeta` מצביע תמיד על תמונה. Wikimedia מחזיר 403 לסורק של פייסבוק, ולכן התמונות מוגשות מהדומיין שלנו דרך `/og-photo?u=` (רק נתיבי תמונה של Wikimedia, `src/lib/og-photo.ts`, נשמר בקאש חודש). (2) Vercel Web Analytics (`@vercel/analytics`, `src/components/layout/analytics.tsx`): אין עוגיות, וטוקנים של שיתוף, הזמנה, טיול וצ'אט מוסתרים לפני השליחה (`analytics-redact.ts`). בתוכנית Hobby אין פרמטרי UTM, כך שרואים את האתר המפנה ולא מאיזו קבוצה. צריך להפעיל את זה בלוח הבקרה (Analytics, ואז Enable), והשינוי נכנס בפריסה הבאה. בדף הפרטיות נוספה שורה, בניסוח שנבחר (1 מתוך 3), ב-12 שפות. (3) Kiwitaxi: הקצב ב-`partner-pages.mts` נשלט ב-`KIWITAXI_PACE_MS`. דף שאינו קיים מחזיר 503 ולא 404, ולכן 503 לא נחשב חסימה. Welcome Pickups חוסם בבדיקת Cloudflare ולא נבדק (מופעל רק עם `WELCOME_PICKUPS=1`). Kiwitaxi נמצא ל-224 מתוך 260 ערים שנבדקו, ו-140 ערים נשארו לפעם הבאה. בדיקות: `analytics-redact.test.ts`.
110. **סבב תיקונים של טל (2026-12-27):** (1) דף הבית: הוסר "פשוט כמו 1, 2, 3"; היעדים מחולקים ל"הכי מבוקשים" (פריז, לונדון, ברצלונה, ניו יורק, אמסטרדם) ול"פחות מוכרים, שווים גילוי" (קוטור, טביליסי, הוי אן, מסאי מארה), ב-`popularPicks`/`offbeatPicks` ב-`showcase.ts`. (2) "לדעת לפני" מסביר שזה מידע על מדינת היעד או מדינות הטיול. (3) אזורי זמן: ב-24 מדינות (איטליה, בריטניה, הודו, מקסיקו ועוד) לא היה ערך, ועוד 10 היו שגויות (ירדן, מרוקו, פרגוואי, תוניסיה, דרום אפריקה). עכשיו מ-zone.tab של IANA (`data/country-timezones.json`, `scripts/world/country-timezones.mts`) והחישוב ב-Intl בזמן ריצה, כולל שעון קיץ (`src/lib/data/timezones.ts`). (4) חשמל לכל המדינות: `data/country-plugs.json` (232 מדינות) מטבלת ויקיפדיה Mains electricity by country לפי IEC (`scripts/world/country-plugs.mts`), ציור של השקע לכל סוג (`socket-face.tsx`), שורה אם מטען ישראלי נכנס (Europlug נכנס ל-C/E/F/H/J/K/L/N) ואזהרת מתח נמוך. (5) תוכניות מוכנות: סינון לפי יבשת (`continent-filter.tsx`). (6) אשף: אחרי בחירת מדינה מופיעה הערה "אפשר להוסיף מדינה נוספת... או ללחוץ המשך" וכותרת מעל רשימת המדינות. (7) שעות הטיסה: "שעת נחיתה ביעד", "שעת המראה מהיעד (בחזרה)", ושתיהן לפי השעון המקומי ביעד.
106. **"מה לא מעניין אתכם?" (בקשת טל, 2026-12-26):** בשלב "חובה לבקר" יש עכשיו גם חלק של מקומות לדלג עליהם. אפשר לבחור 14 סוגים (מסגדים, כנסיות, בתי כנסת, מקדשים, מוזיאונים, גלריות, ארמונות וטירות, שווקים, קניות, גני חיות ואקווריומים, פארקי שעשועים, חופים, מסלולי הליכה בטבע וחיי לילה), ואפשר לרשום מקומות מסוימים בשם. ההעדפה נשמרת ב-`prefs.avoid` (`avoidSchema` ב-`types.ts`). ב-`planner/avoid.ts` יש מסנן קשיח (`exclusionReason` = `"avoided"`), שחל גם על החלפות ועל הצעות בעריכה. מקום ברשימת החובה תמיד גובר עליו. כל בתי התפילה בקטלוג נמצאים בקטגוריה `church`, ולכן מסגד, כנסייה ובית כנסת מזוהים לפי השם בכל השפות שבקטלוג (Camii, Mezquita, מסגד, Synagogue, Kirche...). מקום שנכתב בשם חופשי מסונן לפי התאמת מילים בשם ("Louvre" מסנן את "Louvre Museum"). המקומות שמדלגים עליהם מופיעים גם בסיכום. בדיקות: `avoid.test.ts`.
105. **קישורי הזמנה נפתחים על היעד והתאריכים (בקשת טל, 2026-12-26):** כל ספק נבדק בדפדפן אמיתי. תוקנו: Agoda (רק דף החיפוש מקבל תאריכים, ורק עם מספר העיר שלו; המספרים נאספים מדפי הערים ב-`scripts/world/agoda-ids.mts` ← `data/agoda-cities.json`, ובלי מספר נשאר דף העיר כמו קודם), Hostelworld (החזיר 404, הוחלף בחיפוש Booking.com מסונן להוסטלים או לקמפינג), Kiwi (צריך "עיר-מדינה" גם במוצא, אחרת נוחת בדף הבית), Skyscanner (`adultsv2`/`childrenv2`, אחרת מבוגר אחד), Kayak ו-Momondo (גילאי ילדים ותינוקות), Trip.com (`childqty`/`babyqty`), Rentalcars (חיפוש לפי קואורדינטות, שם מקום הראה דף שגיאה), Klook (`date_range`), Ticketmaster ו-RA (תאריך הערב). שדה התעופה הראשי של בנגקוק, איסטנבול, טאיפיי ודובאי (BKK ולא DMK). אין דרך להעביר תאריך ל-Tiqets, ל-Viator, ל-Discover Cars ול-Songkick: הם נפתחים על היעד בלבד ומופיעים אחרי הספקים שמקבלים תאריך. `LINKS_VERSION` עלה ל-9, ולכן טיולים שמורים מקבלים את הקישורים החדשים בפתיחה. עוד חסר: מספרי Agoda ל-286 ערים, כי Agoda חסם את האיסוף אחרי 114. להריץ שוב מאוחר יותר.
104. **איי תאילנד (בקשת טל, 2026-12-26):** נוספו קופנגן, קו טאו, קו פי פי, קו לנטה וקו צ'אנג. גבולות פוקט (כל האי ולא רק העיר), קראבי (או נאנג וריילי ולא מרכז המחוז), קוסמוי וצ'יאנג מאי נקבעו ידנית (`box`/`at` ב-`scripts/world/cities.ts`). בתאילנד נזרקים מקומות שיש להם רק שם בתאית. מעל הקטלוג יש שכבה שנכתבה ידנית, `scripts/world/islands.mts` ← `data/curated/th.json`, שנטענת ב-`world.ts`: שם ותיאור בעברית ודירוג ל-84 המקומות שבשבילם באים (חוף הירח המלא, מפרץ מאיה, ריילי, הבודהה הגדול, ואט פו), 20 מקומות מוסתרים, ו-33 תוספות שחסרות ב-OSM: מפלים, כפר הדייגים, צ'אטוצ'אק, ושייט יומי (אנג תונג, פאנג נגה, ארבעת האיים, פי פי מפוקט, שנורקלינג בקו טאו). הקואורדינטות מ-Nominatim, שמורות ב-`islands-geo.json`. שייט לאי שישנים בו ממילא יורד מהתוכנית (`tripTo`). מסנן ניצול בעלי חיים (`dropUnwantedPlaces`, לכל העולם) מוריד רכיבת פילים, מופעי קופים ותנינים, "ממלכת הנמרים" וחופי נודיסטים, ומשאיר מקלטים (Elephant Nature Park). שווקי לילה בלי שעות ב-OSM נפתחים ב-17:00. במתכנן: יום מעבר לאי או ממנו, לשמורה או ממנה, או טיסה (יותר מ-400 ק"מ) מתחיל אחרי הצהריים, עם הערה `slow_move` ב-12 שפות (הדגל `island` של העיר, `slowMove` ב-`budgets.ts`). ערך אשכול סופר רק את מה שנכנס ביום (חוף אחד, לא חמישה). השמות בעברית לכל מקומות האיים נמצאים ב-`data/world-he/th.json`. בגלריה נוספו "בנגקוק, קופנגן וקוסמוי" (12 ימים) ו"פוקט, פי פי וקראבי" (10 ימים), ותמונת השער של טיול איים היא האי. מה עוד חסר: תמונה לקו לנטה, ושעות הפעלה אמיתיות לשייטים (כרגע 08:00–17:30 משוער). ליעדים הבאים אפשר להוסיף את פאי וצ'יאנג ראי. בדיקות: `islands.test.ts`.

103. **גלריה ליעדים של ישראלים + ערים צפופות (בקשת טל, 2026-12-25):** נוספו לגלריה אתונה וסנטוריני, 5 ימים בבנגקוק, טביליסי, ניו יורק, לונדון עם ילדים ופריז (`scripts/build-templates.ts`, שמוסיף עכשיו את רשומות הערים מהקטלוג העולמי למדינות שמחוץ לדמו; `ONLY=id1,id2` בונה רק חלק). תאילנד היא רק בנגקוק: בצ'יאנג מאי ובקוסמוי הנתונים עוד לא טובים מספיק (חסר דוי סותפ; ברשימה רכיבת פילים, חוות תנינים, חוף נודיסטים). בבניית התוכניות התגלו שלוש בעיות במתכנן, ותוקנו לכל הטיולים: (1) עיר צפופה התחברה לאשכול אחד ענק (כל מנהטן), ולכן יום ערבב קצוות של העיר. עכשיו אשכול שרחב מפי 2 מרדיוס ההליכה נחתך לחלקים בגודל יום (`splitOversized`, k-means). (2) ערך אשכול היה סכום הציונים, כך שרשימה ארוכה של מוזיאונים קטנים גברה על אזור מגדל אייפל. עכשיו הערך הוא 5 המקומות הטובים בו, ועוד בונוס לכל סמל (iconicity ≥ 0.97). סמל כזה מקבל גם עניין מלא בציון, וסמל בודד שנמצא עד 5 ק"מ מהיום (פסל החירות) מצטרף ליום הקרוב. יום חצי ריק נמשך לאזורים הקרובים, עד 6 ק"מ. (3) מקום לילה (קבוקיצ'ו) הקפיץ את השעון ל-17:00 באמצע היום. עכשיו הוא נדחה לסוף היום. נמצא ותוקן גם באג: כשכל הערים בטיול קיבלו מספר ימים קבוע, השרת קרס (`allocate` עם 0 ערים), והחלוקה גרעה יום מהעיר האחרונה. כל 12 התוכניות בגלריה נבנו מחדש. בדיקות: `dense-city.test.ts` ובדיקה חדשה ב-`city-days.test.ts`.
102. **ערבוב סוגי מקומות בין הימים (בקשת טל, 2026-12-24):** בטיול תל אביב וירושלים יצא יום שכולו כיכרות. הסיבה: הימים נבנים לפי קרבה גאוגרפית, ומקומות מאותו סוג יושבים קרוב זה לזה (הכיכרות במרכז תל אביב, החופים לאורך החוף). עכשיו יש תקרה לכל סוג ביום (`src/lib/planner/kinds.ts`): 2 כיכרות, חוף 1, 3 מקומות תפילה, 2 תצפיות, 2 פארקים, 2 שווקים וכו' (מוזיאונים נשארו עם `maxMuseums`). התקרה חלה גם בחלוקה לימים (`assign.ts`, שמושך עכשיו עד 3 אשכולות שכנים כדי למלא את היום) וגם בהשלמה מהמאגר (`schedule.ts`). מקומות שהמטייל ביקש במפורש לא נחסמים. בנוסף: מקום שמופיע פעמיים בנתונים עם אותו מזהה Wikidata באותה עיר נשאר פעם אחת (`dedupePlaces`; 226 כפילויות ב-58 מדינות, למשל כנסיית הקבר). טיולים שכבר נשמרו משתנים רק אחרי "בנה מחדש".
98. **ספארי (בקשת טל, 2026-12-21, "ואחר כך תבנה את הספארי"):** הקטלוג בנוי סביב אטרקציות בערים, ולכן בקניה היו רק ניירובי ומומבסה, בלי שום שמורה. נוסף סוג יעד חדש, `kind: "park"` (`data/parks/{cc}.json`, נכתב ב-`scripts/world/parks.mts` ומתמזג לקטלוג בטעינה, כך שבנייה מחדש של הקטלוג לא מוחקת אותו): קניה (מסאי מארה, אמבוסלי, אגם נאקורו, סמבורו, צאבו מזרח, נאיוואשה והלס גייט, וגם הפארק הלאומי של ניירובי כמקום בניירובי), טנזניה (סרנגטי, נגורונגורו, טרנגירה, מניארה), דרום אפריקה (קרוגר). לכל שמורה לילות מומלצים (מארה וסרנגטי וקרוגר 3), זמן נסיעה מהעיר הקרובה וטיסה פנימית אם יש. כללי התכנון: שמורה תמיד לינה משלה, לעולם לא טיול יום; יום בשמורה מתחיל ב-06:00 (`budgetForCity`); נסיעות התצפית יוצאות מהלודג' (כל המקומות של שמורה באותה נקודה, בלי הליכה ביניהן); יום בשמורה נבנה לפי האור ולא לפי סדר הליכה (`parkDayOrder`): נסיעת בוקר (נסגרת עד 11:00), פעילות לצהריים, נסיעת אחר הצהריים (נפתחת מ-15:00), מכל מה שעוד לא נוצל בשמורה; יום מעבר אל שמורה או ממנה מתחיל אחרי הצהריים (`lateStart`), עם הודעה `park_transfer` על הדרך; יום הגעה לטיול בשמורה מתחיל בצהריים, ויום עזיבה רק עם נסיעת בוקר. עריכה ידנית שומרת על כל זה. התגית "ספארי" על כרטיסי השמורות בשלב היעד. מגבלות ידועות: שעות הפתיחה של הנסיעות הן הערכה (`partial`); אין עדיין בוצואנה, נמיביה, אוגנדה, רואנדה, זמביה וזימבבואה (אין להן קטלוג); בניירובי סדר האשכולות עדיין מעדיף מרכז עיר גדול על מקומות כמו מרכז הג'ירפות.
97. **שווקים (בקשת טל, 2026-12-21, "טיול בקניה... הציע בעיקר ביקורים בשווקים"):** כל שוק עם שם ב-OpenStreetMap נכנס לקטלוג, ובערים עם מעט אתרים מפורסמים הם מילאו את הרשימה (ניירובי: 52 מתוך 80, כולל "Security light"). עכשיו שוק בלי ערך ויקינתונים נשאר רק אם שמו אומר "שוק" (בכל שפות הקטלוג), ועד 3 לעיר (`limitPlainMarkets`), גם בטעינה של הקטלוג הקיים וגם בבנייה הבאה. 99 ערים הושפעו; בטיול של 8 ימים בקניה השווקים ירדו מ-26 מתוך 39 ביקורים ל-6 מתוך 31.
96. **הקטלוג העולמי בעברית (בקשת טל, 2026-10-10):** 88% מ-24,206 המקומות היו בלי שם בעברית ו-85% בלי תיאור בעברית. Claude כתב בזמן הפיתוח (כמו 75 מקומות הדמו) את כל 21,361 השמות החסרים, ותרגם 4,888 תיאורי ויקיפדיה של 25 המקומות המובילים בכל עיר (מסומנים "תרגום אוטומטי"). `scripts/world/he-todo.mts` מוציא קובצי עבודה ממוספרים, `he-apply.mts` ממזג ל-`data/world-he/{cc}.json`, והטוען (`src/lib/data/world.ts`) מחיל אותם, כך שבנייה מחדש של הקטלוג לא מוחקת. בדרך נמצאו 132 תיאורים שאינם על המקום (ביוגרפיה של האדריכלית זהה חדיד לגשר שייח' זאיד, תחנת הרדיו במקום התורן, הסיירת HMS Ajax במקום האנדרטה); הם נשמרים ב-`wrongSummaries` ונמחקים בכל השפות. ו-10 מקומות ש-OSM נתן להם את שם העיר בעברית (המוזיאון לאמנות האסלאם "דוחה", גן החיות "אנטוורפן") מקבלים את השם הנכון. נותר לסבב איכות: ערכים שאינם אטרקציות (תחנות אוטובוס, תחנות חשמל, חנויות) שסומנו בתרגום.
95. **הקטלוג העולמי הושלם (בקשת טל, 2026-10-10, "המשך להריץ את הערים"):** כל 94 המדינות ברשימה: 384 ערים, 24,206 מקומות, לכל עיר תמונה ושם בעברית (9 שמות בעברית נכתבו ידנית לערים בלי ערך בוויקיפדיה העברית: טולום, פלאוואן, לנגקאווי...). ריצה אחת של 5.5 שעות ל-242 ערים. שלושה תיקונים בדרך: (1) קובץ ארה"ב (כ-11GB) גדול מדי לסריקה אחת, אז ערי ארה"ב משתמשות בקובץ של המדינה שלהן (`CITY_REGION` ב-pbf.ts); קנדה (6.5GB) עברה בסריקה אחת. (2) הדיסק: קבצי ה-PBF הצטברו ל-22GB, עכשיו נמחקים אחרי בניית האינדקס (`TRIPLAN_KEEP_PBF` כדי לשמור), ואינדקס בן פחות מחודש משמש בלי הקובץ. (3) שעות פתיחה: ספריית opening_hours לא מכירה חגים בהרבה מדינות (קפריסין, רוב אסיה ואפריקה) ופוסלת כל כלל עם PH, כך ששעות שלמות נזרקו; עכשיו נזרק רק חלק החגים. וגם: Nominatim מתייק את פוארטו ריקו תחת us ואת הונג קונג ומקאו תחת cn (`COUNTRY_CODES` ב-build-world).
94. **כמה ימים לכל יעד (בקשת טל, 2026-10-09):** "6 ימים במילאנו שאחד מהם טיול לאגם קומו... הוא הפך לי את כל הטיול לאגם קומו. צריך לאפשר להגדיר כמה ימים". שתי בעיות: אגם קומו כ"מקום חובה" לא זוהה (אין נקודה אחת לבקר בה) ונעלם עם `must_visit_unresolved`; ואגם קומו כיעד קיבל חצי מהטיול (מילאנו 1–3, קומו 4–6). עכשיו: (1) `destinations[].cityDays` (slug → ימים); בשלב התאריכים, כשיש יותר מעיר אחת, תיבה "איך לחלק את N הימים?" עם "Triplan יחליט / יום אחד (טיול יום) / N ימים" לכל יעד נוסף, והעיר הראשונה מקבלת את השאר; (2) יעד שנוסף משלב "מקומות חובה" מתחיל ביום אחד; (3) מקום חובה בטקסט חופשי ששמו (בכל שפה) הוא עיר/אזור בקטלוג של מדינות הטיול הופך ליעד של יום אחד (`promoteDestinationWishes`, לפני `loadPlanContext`); (4) במתכנן: יום-יומיים שהתבקשו ליעד במרחק טיול יום ארוך (עד 3 שעות לכיוון) = טיולי יום מהבסיס, גם במצב "לא בטוח"; 3 ימים ומעלה = לינה משלו עם בדיוק הימים שביקשו; בקשות קודמות לטיולי היום שהמתכנן בוחר בעצמו. תוצאה: 7 ימים = מלון אחד במילאנו, אגם קומו ביום 3 בלבד.
93. **הקטלוג העולמי, מצב (2026-10-09 ערב):** בנייה מלאה מחדש עם כללי הבחירה החדשים: 14 מדינות, 139 ערים, 9,588 מקומות, 0 כשלים, 2:43 שעות (כולל הורדת קבצים וסריקה). לכל עיר תמונה ושם עברי: 11 ערים בלי תמונה (שם אנגלי דו-משמעי כמו "Bath" או "Split" נחת על דף פירושונים) תוקנו דרך פריט ויקינתונים של העיר → הערך האנגלי המדויק (`scripts/world/fill-images.mts`, ומעכשיו גם בבנייה עצמה); הוואר וקילרני בלי ערך עברי, השם נכתב ידנית. מדינות: צרפת 14, ספרד 15, בריטניה 14, איטליה 20, גרמניה 12, הולנד 7, בלגיה 4, אוסטריה 5, שווייץ 8, אירלנד 4, פורטוגל 9 (נוסף על 3 ערי הדמו), יפן 13, יוון 8, קרואטיה 6. נשארו ברשימה כ-190 ערים ב-75 מדינות.
92. **יום טיול ארוך במקום ביטול (בקשת טל, 2026-10-09):** "אגם קומו רחוק מדי לטיול יום (234 דק')... שלא יבטל אותו, יכניס ויציע את הדרך הכי מהירה". עכשיו בטיול עם מלון אחד, עיר שהמטייל בחר ורחוקה מהגבול הנוח ליום טיול נשארת כ"יום טיול ארוך" עד 3 שעות לכל כיוון (`LONG_DAY_TRIP_MAX_ONE_WAY`), עם הודעה `long_day_trip` במקום `base_too_far`; מעבר לזה נשאר הביטול עם ההמלצה. היום שומר `dayTrip: { minutesEachWay, long }`, ובכותרת היום בלוק "יום טיול ארוך לאגם קומו: כ-1:56 שעות לכל כיוון" עם כפתורי Google Maps ("הדרך המהירה לשם", "הדרך חזרה למלון", "ברכב"; `dayTripRoutes`), כי Google יודע את הרכבות והמעבורות בפועל ואנחנו רק מעריכים. שני באגים שנמצאו בדרך: (1) תזמון מחדש של יום (ניתוב אמיתי, עריכות) איפס את זמן הנסיעה של יום טיול, כך שגם סינטרה מליסבון קיבלה יום מלא כאילו הנסיעה לא קיימת; עכשיו הזמן נשמר ויורד מהיום. (2) "לא מבטלים עיר שנבחרה" חל בטעות גם כשהמתכנן בחר את הערים בעצמו (איטליה בלי ערים → מילאנו קיבלה מלון משלה); עכשיו רק לערים שהמטייל בחר. וגם: קישורי "איפה לישון" לא כוללים את Agoda (דפי עיר, שם מקום יצר דף לא קיים).
91. **מילאנו + אגם קומו (בקשת טל, 2026-10-09):** "אגם קומו לא מופיע באפשרויות ההוספה". אגם קומו הופיע בשלב היעד, אבל: אריחי ערי הדמו הוצגו פעמיים, הרשימה לא הייתה ממוינת, וחלק מהשמות היו באנגלית; ובשלב "מקומות חובה" החיפוש כיסה רק את הערים שנבחרו. תיקונים: (1) שלב היעד: בלי כפילויות, מיון לפי השם המוצג; (2) שמות ערים בכל 12 השפות מקישורי השפות של ויקיפדיה (`scripts/world/names.ts`, `fill-names.mts`, גם בבנייה); (3) "מקומות חובה" מציע גם יעדים מהקטלוג ("הוסיפו את אגם קומו כיעד בטיול") שמוסיפים את העיר לטיול; (4) בתכנון נמצא באג חמור: בטיול עם בסיס אחד הבסיס היה העיר עם סכום הערך הגבוה, ואגם קומו (80 מקומות בקטלוג) גבר על מילאנו (36 אוצרים), ומילאנו נזרקה כ"רחוקה מדי". עכשיו: ערך עיר = 25 המקומות הטובים בלבד; הבסיס הוא העיר הראשונה שהמטייל בחר (סדר הבחירה נשמר עד המתכנן); במצב "לא בטוח" עיר שנבחרה ורחוקה מדי ליום טיול מקבלת לינה משלה במקום להיזרק; והעיר הראשונה מקבלת לפחות כמו כל יעד אחר. (5) ניקוד: מקום מפורסם (איקוניות ≥0.7) נחשב מעניין גם בלי התאמת תגיות (וילה דל בלביאנלו מתויגת ב-OSM רק "attraction"). (6) בחירת המקומות לקטלוג: כנסיות קטנות עד רבע מהעיר, תצפיות בלי ערך ויקיפדיה רק דרך רצפת הגיוון; אגם קומו ממורכז על בלאג'ו. תוצאה: 5 ימים = מילאנו 3 (דואומו, הסעודה האחרונה, לה סקאלה, בררה...) ואגם קומו 2 (וילה דל בלביאנלו, האי קומצ'ינה, בלאג'ו).
90. **איכות המיקום (2026-10-09, אחרי "איך חסר אגם קומו"):** בבדיקת איטליה נמצאו שתי בעיות בפתרון הערים ב-Nominatim: (1) "Matera", "Pisa", "Siena", "Lecce" נפתרו למחוז בעל אותו שם (מרכז 20–35 ק"מ מהעיר), כי "county" היה ברשימת הסוגים המקובלים בלי סדר עדיפות; עכשיו סדר עדיפות מפורש: עיר/עיירה/מוניציפליה/כפר קודם, אי ואזור אחר כך; ליעדים שהם אי או אזור (`AREA_DESTINATIONS` ב-cities.ts: איביזה, סנטוריני, כרתים, באלי, גואה, אגם קומו, צ'ינקווה טרה...) ההפך. (2) לעיירות קטנות OSM נותן קופסה זעירה (אמלפי 4×5 ק"מ) והחוף סביבן נשאר בחוץ; עכשיו שטח מינימלי של כ-13×13 ק"מ (מקסימום נשאר 25×25). תוצאה: פיזה 41→72 מתוארים ומגדל פיזה ראשון, מטרה 11→64 מקומות עם הסאסי, אמלפי 22→65 כולל ראבלו. לבדיקה ותיקון של ערים קיימות: `--recheck` (פותר מחדש ובונה רק אם המרכז זז מעל 3 ק"מ) ו-`--refresh-small=N`.
89. **ויקיפדיה בבנייה (2026-10-09):** אחרי שהמעבר לקבצים פתר את OpenStreetMap, צוואר הבקבוק עבר לתיאורים: שתי קריאות REST לכל מקום, ו-429 עם המתנות. שני תיקונים: (1) `fetchSummariesBulk` ב-summaries-core: ה-Action API של ויקיפדיה מחזיר תקציר, תמונה ודגל פירושונים ל-20 ערכים בבקשה אחת, עם מעקב הפניות (נבדק מול באת': 40/41 עברית זהה, תמונות 35/35); (2) ה-User-Agent של בקשות ויקיפדיה/ויקינתונים היה גנרי ("contact via repository") וויקימדיה החזירה 429 על כל בקשה; עם כתובת האתר ב-User-Agent אותן בקשות עונות 200 מיד. התיקון משפיע גם על האתר החי (תיאורים בזמן אמת). גם סדר המדינות בשורת הפקודה נשמר עכשיו (`npm run data:world IT GB ...` בונה קודם את איטליה).
88. **מקור קבצים במקום Overpass (בקשת טל, 2026-10-09, "תתחיל עם דרך 1"):** ביום הראשון של הקטלוג השרתים הציבוריים של Overpass קרסו (504/500 גם לשאילתות זעירות), 3–10 ערים בשעה ו-9 כשלים. עכשיו `scripts/world/pbf.ts`: הורדת קובץ המדינה מ-Geofabrik (`GEOFABRIK` ממפה קוד מדינה לנתיב; כמה מדינות חולקות קובץ: GCC, מלזיה-סינגפור, סין-הונג קונג-מקאו, האיטי-דומיניקנית), סריקה ב-3 מעברים עם `osm-pbf-parser-node` (צמתים תואמים; דרכים ויחסים תואמים זוכרים אילו צמתים הם צריכים; קואורדינטות; מרכז), אותה רשת תגים כמו שאילתות Overpass (`matchesAttractionFilter` ב-osm-core, נבדק ביחידה), אינדקס לכל מדינה ב-`~/triplan-osm/<נתיב>.attractions.json`, ועיר = חיתוך לפי bbox. `npm run data:world` משתמש בזה כברירת מחדל; `--source=overpass` לשרתים. מדידה: פורטוגל 425MB → 3 דקות סריקה, 6,689 מועמדים, פארו 48 מקומות. docs/overpass.md מתעד את שלוש הדרכים ואת התיקון: Overpass פרטי לכל העולם עולה 60–120 דולר לחודש, לא 10.
87. **צינור הנתונים העולמי (בקשת טל, 2026-10-09, "הדבר הראשון"):** עד עכשיו כל עיר מחוץ ל-PT/IT/JP נבנתה בזמן אמת (Nominatim/Overpass + Wikidata, 90–110 שניות בפעם הראשונה, ולא עובד מ-Vercel). עכשיו יש קטלוג מוכן מראש: `scripts/world/cities.ts` (כ-330 ערי תיירות ב-~90 מדינות, רשימת בחירה בלבד, לא נתונים), `npm run data:world [CC...] [--only=slug] [--refresh] [--no-summaries]` (`scripts/build-world.ts`): לכל עיר Nominatim (מרכז, bbox, שמות ב-12 שפות), Overpass (אותן שאילתות של הספק החי, `overpassQueriesFor`, פיצול הקופסה ל-4 בטיימאאוט), Wikidata (sitelinks → איקוניות, תוויות), דירוג משותף `selectPlaces` (80 לעיר, דה-דופ, רצפת גיוון: פארקים/תצפיות/שווקים/חופים), ויקיפדיה (תיאור he+en, תמונה) ותמונת העיר. הפלט `data/world/{cc}.json` (אותה סכמה כמו data/pois). ניתן לחידוש (`--refresh`) ולהמשך (ערים קיימות מדולגות). בזמן ריצה: `src/lib/data/world.ts` טוען קובץ מדינה בעצלתיים; `placesForCity` = seed → world → מטמון DB → OSM חי; `/api/cities` מחזיר את ערי הקטלוג מיד (עם תמונות) ובחיפוש שלא מצא, Nominatim; בשאלון ערי הקטלוג הן אריחים כמו ערי הדמו, גם במדינות הדמו ("עוד ערים ב..."); חופים מושאלים גם מהקטלוג; הצעות רשימת המשאלות כוללות אותו. `outputFileTracingIncludes` ב-next.config מבטיח שקבצי data/* נארזים לפונקציות. החלק הטהור של ספק ה-OSM עבר ל-`osm-core.ts` (בלי server-only) כדי שהסקריפט והשרת יחלקו הגדרה אחת; OSM_PROVIDER_VERSION=4. מגבלות: Nominatim 1/שנייה, Overpass שאילתה אחת בכל פעם עם הפסקות, ויקיפדיה בקצב של ליבת התיאורים; ריצה מלאה נמשכת שעות ורצה מהמחשב שלי במנות. מה שאין בקטלוג: מסעדות ומקומות ערב (עדיין Nominatim חי, איטי), אימות שעות מעבר ל-OSM (~40%), ותרגום עברי לתיאורים שיש להם רק ערך אנגלי (מסומן "תרגום ב-Google" עד שיהיה מפתח תרגום).
86. **מילאנו (בקשת טל, 2026-09-13):** עיר דמו שלישית באיטליה, 36 מקומות אוצרים ב-`scripts/pois/italy.ts` (הדואומו, גלריה, לה סקאלה, טירת ספורצה, הסעודה האחרונה, בררה, נאווילי, רובע האופנה, מוזיאונים, פורטה נואובה, סן סירו, אידרוסקאלו ועוד), נפתרו ב-OpenStreetMap עם `npm run data:pois -- IT <ids>` (43 מאומתים, 51 חלקיים, 1 לא מאומת), תיאורים ותמונות מוויקיפדיה, מסעדות ומקומות ערב מ-Overpass, 3 פריטים עונתיים (שבוע העיצוב, שבוע האופנה, Oh Bej), תבנית "סוף שבוע במילאנו". נוסף גם חוף לידו די אוסטיה לרומא (בשביל מצב בטן-גב). שים לב: `data:pois` מוחק את תמונות הערים עד שמריצים `data:summaries IT --images`.
85. **סגנון "בטן-גב" (בקשת טל, 2026-09-13):** `prefs.tripStyle` (explore / relax), שאלה בראש שלב הקצב. במצב relax: כל יום שאינו יום טיול מקבל בלוק `leisure` מהבוקר עד 15:00 בחוף הקרוב (סבב בין החופים ברדיוס 45 ק"מ, חופים אמיתיים לפני מקומות שרק מתויגים "חופים"), או "מנוחה במלון ובבריכה" כשאין חוף; אחריו לכל היותר 2 תחנות; ארוחת הצהריים בחוף. כל יום שלישי מלא (אינדקס 2, 5, 8) הוא יום טיול רגיל אך קל: 3–4 תחנות עם הסיבה "יום טיול בתוך החופשה". ימי הגעה/יציאה הם ימי מנוחה. חופים יוצאים ממאגר האטרקציות. חופים של ערי דמו שכנות מושאלים (החופים של ליסבון רשומים תחת סינטרה) ומתויגים לעיר הקרובה (`borrowBeaches`, `notes: relax: borrowed N beaches`). אין אזהרת "יום קל מדי" כשיש בלוק חוף. כרטיס עם מטרייה, תמונה, "חוף: X"; נושא היום "בטן-גב"; החוף מופיע במפה. תבנית "בטן-גב בליסבון".
84. **פרופילים משפחתיים (בקשת טל, 2026-09-08):** שלב "מי נוסע?" הוא עכשיו שורה לכל אדם: סוג (מבוגר / 65+ / ילד / תינוק), שם (לא חובה), גיל לילדים, ומה חשוב לו (הליכה מועטה, כיסא גלגלים, עגלה, מדרגות, גובה, מנוחת צהריים; רק מה שרלוונטי לסוג). `prefs.travelers`; `party` ו-`accessibility` נגזרים מהשורות (`partyFromTravelers`, `accessibilityFromTravelers`), כך שהמנוע לא השתנה וטיוטות ישנות עם ספירות בלבד הופכות לשורות בפתיחה (`travelersFromParty`). "הליכה מועטה" מפעילה את מצב העדינות במתכנן כמו 65+. שמירה במכשיר (`triplan:family`) וטעינה בטיול הבא. בכל יום בתוכנית שורת "למי היום מתאים": "מתאים לכולם" או "כבד לסבא: הרבה הליכה, יום מאומץ" לפי כללים פשוטים ומוצהרים (`src/lib/trip/day-fit.ts`: מעל 5 ק"מ ל-65+/הליכה מועטה/קטנים, יום מאומץ ל-65+, יום ארוך בלי הפסקה לקטנים, תג wheelchair של המקום לכיסא/עגלה). לא שיפוט רפואי.
83. **מפת "איפה לישון" (2026-09-08):** לכל שהות עד 3 אזורים, מועמדים = מרכז הכובד של כל יום, של כל השהות, והבסיס שהמתכנן בחר; ציון = ממוצע המרחקים למרכז כל יום + חצי מהמרחק הגרוע (בסיס בין שני אזורים מנצח בסיס שמשרת יום אחד); איחוד מועמדים במרחק פחות מ-800 מ'; עוגן = המקום המבוקר הקרוב ("ליד X"); "במרחק הליכה ב-N מתוך M ימים" (2 ק"מ). מחושב בשרת ב-`buildPlanLinks` (`links.sleepZones`, עם קישורי מלונות סביב העוגן דרך בונה הקישורים) כדי שתוכניות שמורות יקבלו אותו ברענון (LINKS_VERSION=7). במפה: עיגולים של 600 מ' עם דירוג, כפתור הצג/הסתר.
82. **"למה דווקא זה" (2026-09-08):** סיבות חדשות מהשעון ב-`timingReasons`: "ראשון בבוקר: נסגר ב-14:00" (סגירה עד 16:00 ואחת משתי התחנות הראשונות), "אחרי הצהריים: נפתח רק ב-14:00", "דווקא היום: סגור ביום שני" (סגור באחד מימי הטיול האחרים), "בסוף היום: תצפית לשקיעה", ו"תחום העניין הראשון שלכם". בכרטיס: 3 צ'יפים + "למה?" שפותח את כל הרשימה. בכותרת היום: "כל התחנות עד N דק' זו מזו", "N מקומות קבועים ליום/לשעה לפי שעות הפתיחה", "צפוי גשם: N מקומות מקורים", "N מקומות מרשימת החובה" (`src/lib/trip/day-why.ts`). תוכניות ישנות מקבלות את הסיבות החדשות רק בבנייה מחדש.
81. **עוד אתרי טיסות (בקשת טל, 2026-09-07, "למה רק Kiwi?"):** בטיול ללונדון הופיע רק Kiwi כי Skyscanner דורש קודי שדה תעופה, ועיר המוצא שהוקלדה לא נמצאה ברשימה (השמות באנגלית בלבד). עכשיו עיר המוצא נפתרת גם בכל שפה: התאמת שם, ואם אין, גיאוקוד ב-Nominatim ושדה התעופה הגדול הקרוב (`src/lib/server/origin-airport.ts`; `buildPlanLinks` הפך אסינכרוני). נוספו Google Flights (משפט חופשי, גם בלי קודים, בלי תוכנית שותפים), Kayak ו-Momondo (`/ORIG-DEST/date/date/Nadults`), ו-Trip.com (קוד עיר: LON ולא LHR, מפת ערים מרובות-שדות ב-`metroCode`). כל הפורמטים אומתו בדפדפן עם תוצאות אמיתיות (TLV–LHR). LINKS_VERSION=6 כדי שתוכניות קיימות יקבלו את הקישורים בפתיחה.
80. **סוגי אירועים לערב (בקשת טל, 2026-09-07, אחרי שהמפתח של Ticketmaster נכנס):** בשלב תחומי העניין, מתחת ל"סגנון ערב", שאלה עם בחירה מרובה: קונצרט, מחזמר, תיאטרון, סטנדאפ, קלאסי ואופרה, מחול, ספורט, משפחה (`prefs.eventTypes`, ריק = הכול; מוסתר כשבחרו "בלי ערבים"). בבניית התוכנית רצות שתי שאילתות ל-Ticketmaster לכל שהות: אחת מוגבלת לסוגים שנבחרו (`classificationName`) ואחת כללית, מאוחדות בלי כפילויות; ההתאמה לסוג נעשית אצלנו לפי הסיווג של המוכר (segment/genre/subGenre, מילות מפתח ב-`src/lib/nearby/event-types.ts`), המועדפים עולים ראשונים ומסומנים "לפי ההעדפות שלכם"; השאר נשארים אחריהם, לא נמחקים. שמות הסיווג של Ticketmaster (Music, Musical, Theatre, Comedy, Classical, Opera, Dance, Sports, Family, Children) הם לפי התיעוד שלהם ולא אומתו מול ה-API בגלל שאין לי מפתח מקומי; אם שם לא קיים, השאילתה המוגבלת מחזירה ריק והכללית עדיין עונה.
79. **באג אזור זמן (נמצא 2026-09-07 בבדיקת Ticketmaster באתר החי):** next-intl יורש את אזור הזמן של השרת (UTC ב-Vercel) ומעביר אותו ללקוח; תאריכי לוח ("2026-10-02") שנבנו כחצות מקומית הוצגו יום אחד מוקדם לכל מי שמזרחה מגריניץ' (ישראל), בסיכום השאלון, בלשוניות הימים, בלוח השנה (גם שמות חודשים וימים), בצ'ק-ליסט, בהדפסה ובשיתוף. מקומית לא נראה כי שרת הפיתוח רץ בשעון ישראל. הפתרון: `useCalendarFormat` בונה את היום בחצות UTC ומעצב ב-UTC; לוח השנה עושה את כל החשבון ב-UTC; שעות אירועים (Ticketmaster) נשמרות כשעת המקום ומודפסות כמו שהן. כלל: תאריך לוח לעולם לא עובר דרך `new Date("YYYY-MM-DDT00:00:00")` לתצוגה.
78. **סבב שני (בקשת טל, אותו יום):** רקע לבן במקום קרם, כחול עמוק במקום ירוק, גופן אחד (Heebo) גם לכותרות (Frank Ruhl Libre הוסר, "מיושן"), ותמונות: לכל מקום עם ערך בוויקיפדיה נשמרת תמונת הפתיח של הערך (`summary[lang].image`, מ-REST `thumbnail`), ולכל עיר דמו תמונת הערך שלה (`city.image`); `npm run data:summaries --images` ממלא (48/86 פורטוגל, 41/58 איטליה, 40/63 יפן, 7/7 ערים). מוצג: רצועת תמונות בדף הבית, תמונת כותרת לכל תבנית בגלריה, אריחי ערים בשאלון, תמונה ממוזערת בכל כרטיס אטרקציה, באנר בתצוגת "עכשיו". קרדיט "תמונה: ויקיפדיה" עם קישור לערך. **תקלה שנתגלתה:** מ-2025 ויקימדיה מגישה לאנונימיים רק רוחבי תמונה קבועים (250/330/500/960/1280/1920), רוחב אחר מחזיר 400; `wikiThumb` מעגל לרוחב הקרוב. תוכניות ישנות מקבלות תמונות בפתיחה הבאה (סמן `he@2`).
77. **עיצוב מחדש (בקשת טל, 2026-09-07): "פחות קלודי".** מה הוחלף: הפלטה (טורקיז + כתום על קרם) לדיו על פשתן עם ירוק אורן עמוק כצבע חזק יחיד ופליז לקווי שיער וסימונים קטנים (dark: פחם חם עם מרווה); הגופנים (Rubik) ל-Heebo לגוף ו-Frank Ruhl Libre (סריף עברי-לטיני) לכותרות ולספרות; רדיוס 12px→6px בכל הרכיבים (55 rounded-2xl, 33 rounded-xl הוחלפו); הגרדיאנט והכתמים הזוהרים בדף הבית לפריסה עריכתית: כותרת סריף גדולה, "eyebrow" עם קו פליז, שלושת השלבים כתוכן עניינים עם ספרות סריף, יתרונות בשלוש עמודות עם מפרידי קו-שיער ובלי כרטיסים; ניווט עליון עם קו תחתון בפליז במקום גלולות; לשוניות עם קו תחתון; כפתורים ריבועיים עם tracking; צ'יפים בשאלון מרובעים. עקרונות: צבע אחד חזק, קווי שיער במקום צללים, סריף לכותרות וספרות, בלי גרדיאנטים/זוהר/emoji. כל טקסט ה-UI, המבנה, ה-RTL וה-e2e נשארו כמו שהיו.
76. **אירועים עם כרטיסים (בקשת טל):** אין API לאירועים שעובד בלי מפתח (בדקתי: Ticketmaster, SeatGeek, Songkick, Eventbrite, PredictHQ, Bandsintown — כולם דורשים רישום). ה-Ticketmaster Discovery API חינמי אחרי רישום של 5 דקות (`docs/deploy.md`), והקוד מוכן: אירועים בתאריך, טווח מחירים, תמונה, וכפתור "לרכישת כרטיסים" (עם `rel=sponsored`; עמלה דרך Impact כשמגדירים `AFFILIATE_QUERY_TICKETMASTER`). נוסף בלוק "אירועים והופעות בתאריכי הטיול" מעל התוכנית שמרכז את כל האירועים של כל הימים. **לא נבדק מול ה-API האמיתי** עד שטל ייצור מפתח.
74. **"היום קל מדי" שלא הגיב (בקשת טל):** הכפתור בחר את המקום הפנוי הטוב ביותר ברדיוס 3 ק"מ מהתחנה האחרונה ושלח לתזמון; כשהמקום לא נכנס (תקציב הליכה, שעות פתיחה) היום חזר זהה בלי הסבר. עכשיו: עד 8 מועמדים ברדיוס 4 ק"מ מהתחנה האחרונה או מהבסיס, הראשון ששורד את התזמון נכנס; וכשבאמת אין מה להוסיף/להוריד, הודעה "לא היה מה לשנות" במקום שתיקה (`plan.editNoChange`).
64. **תיאור בשפת הממשק גם כשאין ערך בוויקיפדיה (10, בקשת טל):** שלוש שכבות. (א) למקומות הדמו שיש להם רק ערך באנגלית, הטקסט העברי הוא תרגום של הפתיח האנגלי שתרגם Claude בזמן הפיתוח (73 מקומות), מסומן `translatedFrom: "en"` ומוצג עם "(תרגום אוטומטי, ויקיפדיה)" וקישור לערך האנגלי. (ב) בזמן ריצה, לכל שפת ממשק: כשיש `ANTHROPIC_API_KEY` המערכת מתרגמת את הפתיח האנגלי דרך Claude (`src/lib/providers/translate.ts`, מודל `ANTHROPIC_TRANSLATE_MODEL`, ברירת מחדל Haiku 4.5, עד 40 טקסטים בבקשה, tool-use), שומרת ב-DB ומסמנת. **לא נבדק מול ה-API האמיתי** (אין מפתח) — נבדק רק שהקוד מתקמפל ושבלי מפתח שום דבר לא נשלח. (ג) בלי מפתח: הטקסט האנגלי מוצג עם קישור "תרגום ב-Google" (translate.google.com עם הטקסט בכתובת; חינמי, בלי מפתח, נפתח בלשונית חדשה). התוכנית זוכרת לאילו שפות כבר ביקשה תיאורים (`summariesFor`) כדי לא לפנות לוויקימדיה בכל פתיחה. גם 4 מזהי ויקידאטה שגויים בקבצי ה-seed תוקנו (מרכז התרבות בלן, אומוידה יוקוצ'ו, חור המנעול באוונטין, אגם אשי).


---

## 10. דברים במסמך שאינם ריאליים / דורשים תיאום ציפיות

הוראה 11 במסמך ביקשה לומר ולא להמציא פתרון שקט. אז:

1. **"עובד במלואו בלי אף מפתח API" מול "כל מדינות העולם":** בלי מפתח, ה-POIs מגיעים מ-Overpass (OSM). זה חינמי אבל **איטי (5–30 שניות לשאילתה), מוגבל בקצב, ולפעמים נופל**. הדאטה של OSM גם לא אחיד: בפריז יש שעות פתיחה לרוב האתרים, בכפר בגאורגיה כמעט לא. לכן: **3 יעדי הדמו יעבדו מצוין תמיד; שאר העולם יעבוד "כמיטב היכולת" עם הרבה `unverified`.** זה לא באג, זו מציאות הדאטה. ראה שאלה 2.
2. **`iconicity` ו-`visitMinutes`:** אין מקור חינמי לזה. ל-3 יעדי הדמו אכתוב ידנית. לשאר — היוריסטיקה (קיום ערך Wikipedia / Wikidata, קטגוריה) ומסומן כמוערך.
3. **"אסור לשבץ מוזיאון ביום סגירה":** ניתן לאכוף רק כשיש שעות פתיחה. כשאין — אזהרה "לא אומת", לא חסימה. אחרת רוב העולם יהיה ריק.
4. **Lighthouse 90+ בכל הקטגוריות** עם MapLibre + 12 שפות: נגישות/best-practices/SEO 100 בכל הדפים שנמדדו. ביצועים אחרי 8c: בית 85–90, "לדעת לפני" ~88, שאלון ~79 (מובייל מדומה, מחשב מקומי, מדיאן 3 ריצות). המכשול שנשאר הוא ה-hydration של React/Next (~1 שנייה במכשיר מדומה) ולא הקוד של האפליקציה; ראה הנחות 57–58. Framer Motion הוסר לטובת CSS.
5. **קישורי שותפים:** בלי affiliate IDs (שדורשים הרשמה ואישור אצל כל רשת) הקישורים יהיו deep links רגילים. הקוד יהיה מוכן; ה-IDs באחריותך.
6. **היקף:** זה פרויקט של חודשים לצוות. אני אבנה אותו milestone אחר milestone, אבל תצפה ש-milestones 5–8 ייקחו כל אחד כמה סשנים ארוכים. "העדף פתרון שרץ" — אני אפעיל את זה בכל צומת.

---

## 11. יומן milestones

| # | סטטוס | תאריך | branch | הערות |
|---|---|---|---|---|
| 1 | ✅ הושלם | 2026-09-03 | `milestone-1-foundation` | Deploy ל-Vercel נדחה (אין חשבון עדיין). נבדק ידנית בדפדפן: he/en, RTL/LTR, dark mode, מובייל, 404, manifest |
| 2 | ✅ הושלם | 2026-09-03 | `milestone-2-data-model` | סכימת Prisma (10 מודלים, SQLite), 250 מדינות עם שמות בעברית, 207 אטרקציות ב-7 אזורים (ליסבון, סינטרה/קשקאיש, פורטו, רומא, טיבולי, טוקיו, קמאקורה/האקונה) מאומתות מול OSM, דף "לדעת לפני הטיול" לכל מדינה + חיפוש, 27 בדיקות |
| 3 | ✅ הושלם | 2026-09-04 | `milestone-3-wizard` | 10 שלבים, ולידציה ב-Zod, שמירת טיוטה אוטומטית (localStorage), מצב אורח עם "הטיולים שלי", דירוג תחומי עניין בגרירה, המלצת בסיס אחד/נודד. 41 בדיקות יחידה + 4 בדיקות Playwright (טלפון + דסקטופ) |
| 4 | ✅ הושלם | 2026-09-04 | `milestone-4-planner` | מנוע טהור ב-`src/lib/planner/` (13 מודולים): תקציבים, סינון וניקוד, DBSCAN, בסיס אחד/נודד, שיבוץ ימים, מזג אוויר, גיוון, לוח זמנים עם שעות פתיחה, הסברים, ולידציה + תיקון אוטומטי, פעולות עריכה. 115 בדיקות כולל 4 תרחישים ו-40 מטיילים אקראיים. `POST /api/plan` + תצוגת תוכנית ראשונית בדף הטיול |
| 5 | ✅ הושלם | 2026-09-04 | `milestone-5-plan-views` | 4 תצוגות מסונכרנות (ציר זמן, מפה MapLibre + OpenFreeMap, לוח שנה, רשימה), גרירה בתוך יום ובין ימים, החלפת פעילות עם 3 חלופות, נעילה, "עמוס/קל מדי", "בנה מחדש", ביטול, מצב "עכשיו" עם ניווט. `POST /api/plan/edit` עם פעולות מובנות (אותו פורמט ישמש את הצ'אט ב-8) |
| 6 | ✅ הושלם | 2026-09-04 | `milestone-6-providers` | שכבת ספקים ב-`src/lib/providers/` עם interface + אמיתי + mock לכל קטגוריה: ניתוב OSRM (זמני הליכה/רכיבה/נסיעה אמיתיים), Open-Meteo (תחזית 16 יום או "שנה שעברה"), Nager.Date (חגים), Frankfurter (מטבע), Nominatim + Overpass (כל מדינות העולם, עם cache ב-DB), קישורי הזמנה דרך `buildAffiliateLink` אחד. הכול בלי מפתחות; `TRIPLAN_OFFLINE=true` מאלץ mocks |
| 7 | ✅ הושלם | 2026-09-04 | `milestone-7-export-offline` | ייצוא ICS/GPX/KML (לקוח), דף הדפסה/PDF, קישור שיתוף (צפייה או עריכה, נשמר ב-DB), PWA עם service worker: דפים network-first, אריחי מפה cache-first, דף אופליין; "הורד למצב אופליין" שומר את המפה של האזורים; תקציב מוערך, רשימת ציוד חכמה, צ'ק-ליסט עם תאריכי יעד והתראות |
| 8a | ✅ הושלם | 2026-09-04 | `milestone-8a-locales` | 12 שפות (10 חדשות תורגמו על ידי Claude, 651 מחרוזות כל אחת, דורשות ביקורת דובר שפת אם), ערבית RTL, Rubik ב-4 subsets + גופני מערכת ל-CJK/הינדי, מתג ק"מ/מייל בתפריט השפה, 24 בדיקות Playwright לשפות (lang/dir/RTL/אין מפתחות חסרים), `npm run lighthouse` (Chromium של Playwright). תיקוני נגישות מ-Lighthouse: ניגודיות כפתור ראשי, `<li>` תקין ברשימת "איך זה עובד", שם נגיש לכרטיסי מדינה. Lighthouse (מובייל, build ייצור, מחשב מקומי): נגישות/best-practices/SEO 100 בכל הדפים שנמדדו; ביצועים 63–85 (LCP 3–4 שניות, TBT עד 1.5 שניות בשאלון). יעד 90+ בביצועים נשאר ל-8b |
| 8b | ✅ הושלם | 2026-09-04 | `milestone-8b-accounts` | Auth.js v5 עם Prisma adapter (טבלאות Account/Session/VerificationToken), כניסה בקישור למייל (Resend כשיש מפתח, אחרת קישור דמו על המסך) ו-Google כשיש מפתחות; `TripSync`: טיולי אורח עולים לחשבון בכניסה, כל שינוי מקומי נשמר לשרת, טיולים מהחשבון מתמזגים ל-localStorage (`/api/trips`); פרופיל מטייל (`/profile`, `/api/profile`) שממלא שאלון חדש; "כבר ביקרתי כאן" בתפריט כל אטרקציה (`/api/visited`) שמוציא מהתוכנית ומהטיולים הבאים; יומן טיול (טאב "יומן": טקסט ודירוג לכל יום, נשמר עם הטיול); גלריה של 4 תוכניות מוכנות מ-`data/templates/` (`npm run data:templates`) עם "העתק לטיולים שלי". 2 בדיקות e2e חדשות (כניסה+מיגרציה, גלריה→ביקרתי→יומן→פרופיל→שאלון) |
| 8c | ✅ הושלם | 2026-09-05 | `milestone-8c-collab-ai-perf` | תכנון משותף: קישור הזמנה (עורך/צופה, מתחלף/מבוטל), חברים, הצבעות 👍👎 על כל אטרקציה, הערות (לטיול/ליום), polling כל 30 שניות, "האחרון מנצח"; צופה רואה בלבד. צ'אט AI: `POST /api/chat` עם Anthropic tool-use שמחזיר רק פעולות עריכה מובנות (אותו `EditOp`), מסונן מול מזהים אמיתיים, ומופעל דרך `/api/plan/edit` הרגיל; בלי מפתח הטאב מסביר "דורש מפתח". ביצועים: תוקן import של radix-ui שמשך את כל הספרייה (−80KB), Framer Motion הוחלף ב-CSS (−40KB), שלבי השאלון בקבצים נפרדים, הודעות i18n נשלחות ללקוח לפי דף ולא כל הקטלוג, דגלים מאוחסנים מקומית (`npm run data:flags`), CSS מוטמע ב-HTML, בלי prefetch לניווט, אינדקס המדינות מרונדר בשרת (24 ראשונות + "הצג הכל"); תוקן באג גלישה אופקית ב-RTL. Lighthouse (מדיאן 3 ריצות, מובייל מדומה, מחשב מקומי): בית 85–90, שאלון ~79, "לדעת לפני" ~88; נגישות/best-practices/SEO 100. 2 בדיקות e2e חדשות (שני משתמשים משתפים פעולה; צ'אט בלי מפתח) |
| 9 | ✅ הושלם | 2026-09-05 | `milestone-9-links-navigation` | קישורים עמוקים לכל 12 אתרי השותפים (עיר באנגלית + תאריכים + נוסעים), שדה "מאיפה טסים" בשאלון, השכלת רכב (Rentalcars, Discover Cars) למי שבחר רכב, `AFFILIATE_QUERY_<אתר>` לכל תוכנית + `docs/affiliates.md`, הסבר על כל אתר ב-12 שפות (מתחת לקישורים ובדף הגילוי עם סטטוס פעיל/רגיל), כפתור "נווטו את היום ב-Google Maps" לכל יום, מסלולים על רחובות אמיתיים במפה דרך `POST /api/route` (OSRM). e2e חדש לכל זה |
| 13 | ✅ הושלם | 2026-09-06 | `milestone-13-deploy` | האתר חי ב-https://triplan-rho.vercel.app (Vercel Hobby + Neon Free בפרנקפורט). Prisma ל-PostgreSQL, `vercel.json`, `docs/deploy.md`. הפריסה הראשונה נכשלה ב-timeout של 60 שניות ותוקנה (סעיף 73). תכנון אורח, רשימת חובה, 65+ ותיאורים נבדקו מול האתר החי |
| 12 | ✅ הושלם | 2026-09-05 | `milestone-12-interests-seasonal-seniors` | 5 תחומי עניין מדורגים + "אטרקציות", "מה קורה בתקופה שלכם" (18 פריטים מאוצרים עם מקורות, בשלב התאריכים ומעל התוכנית), הנחות 65+ (כללי מדינה + 17 מקומות, רק כשיש בן 65+), רשימת חובה: סיווג מ-OSM + תיאור מ-Wikidata, מסעדה משובצת בצהריים/ערב, לא נופלת בעריכות. `LINKS_VERSION` 4 כדי שתוכניות ישנות יקבלו את הבלוקים בפתיחה |
| 11 | ✅ הושלם | 2026-09-05 | `milestone-11-wishlist-dining-evenings` | שלב "חובה לבקר" (השלמה מהמאגר, טקסט חופשי מאותר ב-Nominatim, +1 בניקוד, אזהרה אם לא נכנס), מסעדות ליד כל ארוחה וארוחת ערב ליד המלון מ-OpenStreetMap (Overpass, בקשה אחת לתוכנית), סגנון ערב בשאלון ובלוק "בערב" לכל יום עם מקומות, אירועים (Ticketmaster כשיש מפתח) וקישורי חיפוש לתאריך ב-4 אתרים חדשים בדף הגילוי. 12 שפות (84 מפתחות חדשים), בדיקות יחידה ל-planner/סיווג/קישורים, e2e מלא |
| 10 | ✅ הושלם | 2026-09-05 | `milestone-10-place-descriptions` | שורת תיאור לכל אטרקציה בכרטיס, בתצוגת "עכשיו" ובהדפסה: פתיח ויקיפדיה בשפת הממשק (או תיאור ויקידאטה, או קטגוריה), עם קישור למקור. `summary` על המקום (seed he+en דרך `npm run data:summaries`, עמודה ב-DB, צילום בתוכנית), מילוי אוטומטי בבנייה/עריכה ובפתיחת תוכניות ישנות דרך `POST /api/places/summaries`. 27 שמות קטגוריות ב-12 שפות. בדיקות יחידה לחיתוך הטקסט, e2e על תוכנית מהגלריה. **תוספת באותו יום (בקשת טל):** תיאור בעברית גם כשאין ערך עברי — תרגום מוכן מראש ל-73 מקומות הדמו, תרגום בזמן ריצה לכל שפה דרך Claude כשיש מפתח, וקישור "תרגום ב-Google" בלי מפתח; הכול מסומן כתרגום |

---

## 12. שאלות פתוחות (עד 5)

התשובות ייכתבו כאן אחרי קבלתן.

| # | שאלה | תשובה (2026-09-03) |
|---|---|---|
| 1 | Vercel / GitHub / Postgres — יש חשבונות? | אין עדיין. בונים מקומית; ה-deploy נדחה עד פתיחת חשבונות (אדריך צעד-צעד) |
| 2 | מדיניות דאטה מחוץ ל-3 יעדי הדמו | עד milestone 6: רק יעדי הדמו, שאר המדינות מסומנות "בבנייה". מ-6: Overpass בזמן אמת + סימון unverified |
| 3 | אילו 3 יעדי דמו | פורטוגל (ליסבון + פורטו), איטליה (רומא), יפן (טוקיו) |
| 4 | מפתח Anthropic לצ'אט | אין. הצ'אט נבנה ב-milestone 8; עד אז כפתור "דורש מפתח" |
| 5 | he+en בלבד עד milestone 8? | כן. 10 השפות הנוספות ב-milestone 8, מסומנות כדורשות בדיקת דובר |
