/**
 * Accessibility scan with axe-core (WCAG 2.0/2.1 A + AA, the level Israeli standard IS 5568 asks for).
 *
 *   node scripts/a11y-scan.mjs [baseUrl]        default http://localhost:3000
 *
 * Scans the main pages in Hebrew (RTL) and English (LTR), desktop and mobile, light and dark,
 * plus a trip page cloned from the gallery. Prints every violation with the elements it hit.
 * Exit code 1 when anything serious or critical is found.
 */
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const pages = [
  "/he",
  "/en",
  "/he/plan/destination",
  "/he/plan/dates",
  "/he/plan/party",
  "/he/gallery",
  "/he/trips",
  "/he/signin",
  "/he/disclosure",
  "/he/know-before",
  "/he/know-before/jp",
  "/he/privacy",
  "/he/accessibility",
  "/he/profile",
];
const variants = [
  { name: "desktop-light", viewport: { width: 1280, height: 900 }, colorScheme: "light" },
  { name: "mobile-light", viewport: { width: 375, height: 812 }, colorScheme: "light", isMobile: true },
  { name: "desktop-dark", viewport: { width: 1280, height: 900 }, colorScheme: "dark" },
];

const browser = await chromium.launch();
const seen = new Map(); // rule id -> { impact, help, url, hits: Set }
let serious = 0;

async function scan(page, label) {
  // Stop the hero slideshow and other motion so colour contrast is measured on a still frame.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  for (const v of result.violations) {
    const key = v.id;
    const entry = seen.get(key) ?? { impact: v.impact, help: v.help, helpUrl: v.helpUrl, where: new Map() };
    for (const n of v.nodes) {
      const target = n.target.join(" ");
      if (!entry.where.has(target)) entry.where.set(target, { label, summary: n.failureSummary?.split("\n").slice(0, 3).join(" | ") });
    }
    seen.set(key, entry);
    if (v.impact === "serious" || v.impact === "critical") serious++;
  }
  console.log(`${label}: ${result.violations.length} rule(s) failed`);
}

for (const variant of variants) {
  const context = await browser.newContext({
    viewport: variant.viewport,
    colorScheme: variant.colorScheme,
    isMobile: variant.isMobile ?? false,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  for (const path of pages) {
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(800);
    await scan(page, `${variant.name} ${path}`);
  }
  // A real trip page: clone the first gallery template.
  if (variant.name === "desktop-light" || variant.name === "mobile-light") {
    await page.goto(base + "/he/gallery", { waitUntil: "networkidle" });
    const btn = page.getByRole("button", { name: /שכפל|העתק|השתמש|clone|use/i }).first();
    if (await btn.count()) {
      await btn.click();
      await page.waitForURL(/\/trip\//, { timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await scan(page, `${variant.name} ${new URL(page.url()).pathname}`);
    } else {
      console.log("no gallery clone button found");
    }
  }
  await context.close();
}
await browser.close();

console.log("\n==== violations by rule ====");
for (const [id, e] of seen) {
  console.log(`\n[${e.impact}] ${id}: ${e.help}\n  ${e.helpUrl}`);
  let i = 0;
  for (const [target, w] of e.where) {
    if (i++ >= 60) {
      console.log(`  … and ${e.where.size - 60} more`);
      break;
    }
    console.log(`  - ${w.label}  ${target}\n      ${w.summary}`);
  }
}
process.exit(serious > 0 ? 1 : 0);
