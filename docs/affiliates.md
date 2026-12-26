# תוכניות שותפים (affiliate) - מדריך הרשמה והגדרה

TripZazu מקשר מכל תוכנית טיול לאתרי הזמנה חיצוניים: מלונות, טיסות, השכרת רכב וכרטיסים.
כל קישור נפתח **כבר על העיר, התאריכים ומספר הנוסעים** של הטיול. כשמגדירים מזהה שותף,
אותו קישור מקבל גם פרמטר מעקב, ואתם מקבלים עמלה על הזמנות שנעשות דרכו. בלי מזהה,
הקישורים עובדים בדיוק אותו דבר, רק בלי עמלה. דף `/disclosure` באתר מציג למשתמשים מה פעיל.

**חשוב:** רוב התוכניות דורשות אתר חי עם כתובת אמיתית לפני שמאשרים אותכם.
לכן: קודם מעלים את TripZazu לאינטרנט, אחר כך נרשמים.

## איך מגדירים

הקוד קורא את המזהים ממשתני סביבה (ב-Vercel: Settings → Environment Variables; מקומית: קובץ `.env.local`).
אחרי שינוי משתני סביבה צריך לפרוס מחדש (Vercel עושה את זה בלחיצה).

לשש התוכניות הנפוצות יש משתנה ייעודי. לכל השאר יש משתנה כללי בפורמט
`AFFILIATE_QUERY_<שם האתר>` שמכיל את מחרוזת המעקב **בדיוק כפי שהיא מופיעה בקישור שמחולל השותפים של האתר מפיק**
(החלק שאחרי סימן השאלה). דוגמה: אם Agoda נותנים לכם קישור שנגמר ב-`?cid=1234567`, מגדירים
`AFFILIATE_QUERY_AGODA=cid=1234567`.

| אתר | מה זה | היכן נרשמים | משתנה סביבה |
|---|---|---|---|
| Booking.com | מלונות ודירות | **רק דרך רשת CJ** (התוכנית הישירה נסגרה ביוני 2025, ו-Awin ב-30 ביוני 2026). נרשמים ב-https://www.cj.com כ-Publisher ומגישים בקשה ל-Booking.com | `AFFILIATE_WRAP_BOOKING` (תבנית הקישור של CJ, ראו למטה). `AFFILIATE_BOOKING_AID` רק למי שעדיין יש לו חשבון ישיר ישן |
| Hotels.com | מלונות (Expedia Group) | https://www.expediagroup.com/affiliates (Expedia Group Affiliate Program) | `AFFILIATE_WRAP_HOTELSCOM` אם מקבלים קישור הפניה, אחרת `AFFILIATE_QUERY_HOTELSCOM` |
| Agoda | מלונות, חזק באסיה | https://partners.agoda.com | `AFFILIATE_QUERY_AGODA` (למשל `cid=...`) |
| Hostelworld | הוסטלים | https://www.hostelworld.com/affiliates (רשת Partnerize) | `AFFILIATE_QUERY_HOSTELWORLD` |
| GetYourGuide | כרטיסים וסיורים | https://partner.getyourguide.com | `AFFILIATE_GETYOURGUIDE_PARTNER_ID` |
| Viator | סיורים (TripAdvisor) | https://www.viator.com/affiliates | `AFFILIATE_VIATOR_PID` |
| Tiqets | כרטיסים למוזיאונים | https://www.tiqets.com/en/partners | `AFFILIATE_TIQETS_PARTNER` |
| Klook | כרטיסים, אסיה | https://affiliate.klook.com | `AFFILIATE_KLOOK_AID` |
| Kiwi.com | טיסות | https://www.travelpayouts.com (רשת Travelpayouts; 3% מההזמנה, עוגייה 30 יום) | `AFFILIATE_WRAP_KIWI` (תבנית הקישור של Travelpayouts) |
| Skyscanner | השוואת טיסות | רשת Impact (https://impact.com). דורש אתר HTTPS עם **יותר מ-5,000 מבקרים בחודש**: להגיש רק כשיש תנועה | `AFFILIATE_WRAP_SKYSCANNER` |
| Google Flights | השוואת טיסות | אין תוכנית שותפים (הקישור נשאר כי הוא שימושי) | — |
| Kayak | השוואת טיסות | https://www.kayak.com/affiliates (Kayak Affiliate Network, גם Momondo) | `AFFILIATE_QUERY_KAYAK` |
| Momondo | השוואת טיסות | אותה רשת של Kayak | `AFFILIATE_QUERY_MOMONDO` |
| Trip.com | טיסות (סוכנות) | https://www.trip.com/partners/affiliate/ | `AFFILIATE_QUERY_TRIPCOM` |
| Rentalcars.com | השכרת רכב (Booking) | https://www.rentalcars.com/affiliates | `AFFILIATE_QUERY_RENTALCARS` |
| Discover Cars | השוואת השכרת רכב | https://www.discovercars.com/affiliate | `AFFILIATE_QUERY_DISCOVERCARS` (למשל `a_aid=...`) |
| Ticketmaster | כרטיסים להופעות ותיאטרון (בלוק הערב) | https://www.ticketmaster.com/affiliates (רשת Impact) | `AFFILIATE_WRAP_TICKETMASTER` |
| Eventbrite | אירועים מקומיים (בלוק הערב) | אין תוכנית שותפים ציבורית; הקישור רגיל | `AFFILIATE_QUERY_EVENTBRITE` (אם תיפתח) |
| Songkick | הופעות לפי עיר ותאריך (בלוק הערב) | אין תוכנית שותפים ציבורית; הקישור רגיל | `AFFILIATE_QUERY_SONGKICK` (אם תיפתח) |
| Resident Advisor | מועדונים ומסיבות (חיי לילה) | אין תוכנית שותפים ציבורית; הקישור רגיל | `AFFILIATE_QUERY_RESIDENTADVISOR` (אם תיפתח) |

הכתובות נכונות לדצמבר 2026. אם קישור ההרשמה זז, חפשו "<שם האתר> affiliate program".

## רשתות שמעבירות את הלחיצה דרכן (CJ, Travelpayouts, Impact)

חלק מהתוכניות לא נותנות פרמטר שמוסיפים לקישור, אלא קישור הפניה שעובר קודם דרך הדומיין של הרשת
ורק אז מגיע לאתר. בשבילן יש משתנה `AFFILIATE_WRAP_<שם האתר>` שמכיל **תבנית** של קישור כזה, עם `{url}`
במקום כתובת היעד. Triplan שם שם את הקישור העמוק (עיר, תאריכים, נוסעים), מקודד.

איך מכינים את התבנית:
1. במחולל הקישורים העמוקים של הרשת (CJ: Deep Link Generator; Travelpayouts: Tools → Links; Impact: Create a Link)
   מדביקים כתובת כלשהי של האתר, למשל `https://www.booking.com/`, ומעתיקים את הקישור **הארוך** שיוצא (לא את המקוצר).
2. מוצאים בו את כתובת היעד המקודדת (`https%3A%2F%2Fwww.booking.com%2F`) ומחליפים אותה ב-`{url}`.
3. דוגמאות למבנה (המספרים שלכם יהיו אחרים):
   - CJ: `AFFILIATE_WRAP_BOOKING=https://www.anrdoezrs.net/click-1234567-7654321?url={url}`
   - Travelpayouts: `AFFILIATE_WRAP_KIWI=https://tp.media/r?marker=123456&trs=789&p=3555&u={url}`
   - Impact: `AFFILIATE_WRAP_SKYSCANNER=https://skyscanner.pxf.io/c/1234567/1027991/13416?u={url}`

התבנית חייבת להתחיל ב-`https://` ולהכיל `{url}` פעם אחת בדיוק, אחרת המערכת מתעלמת ממנה והקישור נשאר רגיל.
כשתבנית מוגדרת היא גוברת: הקישור כולו עובר דרך הרשת.

## תוכניות Travelpayouts שכבר פעילות

התוכניות שאושרו (Klook, Tiqets, Aviasales, Localrent, Kiwitaxi, Welcome Pickups, Airalo) מוגדרות בקוד, ב-`TRAVELPAYOUTS` ב-`src/lib/providers/affiliate.ts`. כשתוכנית נוספת מאושרת (למשל Booking.com אחרי שהאתר יגיע ל-1,000 מבקרים בחודש), מייצרים לה קישור ב-Tools → Links, מדליקים "Full link", ומעתיקים ממנו את `campaign_id` ואת `p` לרשימה.

## Travelpayouts Drive

הקוד של Drive (מהדשבורד של Travelpayouts, מזהה 623654) נמצא ב-`src/lib/travelpayouts-drive.ts`. הוא הופך אוטומטית קישורים לאתרים שבתוכנית של Travelpayouts לקישורי שותפים.
כשהוא נטען הוא שם עוגייה ושולח נתוני צפייה, ולכן הוא נטען **רק אחרי שהמבקר אישר בהודעת העוגיות**. לכבות: `TRAVELPAYOUTS_DRIVE=false` ב-Vercel.

## מה כדאי לדעת

- **עמלות אופייניות** (משתנות): מלונות 3–6% מההזמנה (Booking 25–40% מעמלת Booking עצמה), כרטיסים 8–10%, טיסות 1–3% או סכום קבוע, רכב 5–8%. הנתונים המדויקים בדשבורד של כל תוכנית.
- **Booking.com** דורש בדרך כלל תנועה מינימלית לפני האישור, ואפשר לקבל סירוב ראשון. שווה לנסות שוב אחרי חודש-חודשיים של תנועה.
- **Travelpayouts** מאגדת כמה אתרי טיסות ורכב תחת חשבון אחד (Kiwi, לפעמים Skyscanner, Discover Cars ועוד). זו נקודת התחלה נוחה.
- **הקישורים העמוקים** (עיר + תאריכים) נבנו לפי מבנה הכתובות הציבורי של כל אתר. Rentalcars ו-Discover Cars לא נבדקו מול חשבון שותף: אם מחולל הקישורים שלהם נותן מבנה אחר, זה השינוי היחיד שצריך, בקובץ `src/lib/providers/affiliate.ts`.
- **חובה חוקית**: דף `/disclosure` מסביר למשתמשים על העמלות, וכל קישור מסומן "קישור שותפים" עם `rel="sponsored"`. בישראל ובאיחוד האירופי זה נדרש. אל תסירו את זה.
- **פרטיות**: הקישורים לא מעבירים שום מידע על המשתמש מלבד העיר, התאריכים ומספר הנוסעים שהם עצמם הזינו.

## איך בודקים שזה עובד

1. מגדירים את המשתנה ופורסים מחדש.
2. פותחים תוכנית טיול ולוחצים על קישור. הכתובת צריכה להכיל את פרמטר המעקב (למשל `partner_id=`), או לעבור דרך דומיין הרשת (CJ / Travelpayouts / Impact) ולנחות על החיפוש הנכון.
3. ב-`/disclosure` האתר אמור להיות מסומן "קישור שותפים פעיל".
4. בדשבורד של התוכנית אמורות להופיע "לחיצות" תוך יום.
