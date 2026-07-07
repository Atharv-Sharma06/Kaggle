// Drive the running app and capture screenshots for verification.
// Usage: node scripts/screenshot.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:3000";
const outDir = process.argv[3] ?? "/tmp";

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text());
});
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

// 1. Tracker
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(6000); // let the globe build satrecs + render
await page.screenshot({ path: `${outDir}/1-tracker.png` });

// 2. Select the ISS via search
await page.fill('input[aria-label="Search satellites"]', "ISS");
await page.waitForTimeout(600);
const result = page.locator("ul button", { hasText: "ISS" }).first();
if (await result.count()) {
  await result.click();
  await page.waitForTimeout(5000); // AI explainer (local) + telemetry
  await page.screenshot({ path: `${outDir}/2-satellite-panel.png` });
} else {
  console.log("!! ISS search result not found");
}

// 3. Ask AI drawer
await page.click('button[aria-label="Ask the AI anything about space"]');
await page.waitForTimeout(400);
await page.click("text=Why do satellites stay in orbit?");
await page.waitForTimeout(2500);
await page.screenshot({ path: `${outDir}/3-ask-ai.png` });

// 4. Learn
await page.goto(`${base}/learn`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${outDir}/4-learn.png` });

// 5. Compare
await page.goto(`${base}/compare?a=25544`, { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${outDir}/5-compare.png` });

// 6. Quiz
await page.goto(`${base}/quiz`, { waitUntil: "networkidle" });
await page.click("text=Beginner");
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/6-quiz.png` });

// 7. Events
await page.goto(`${base}/events`, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${outDir}/7-events.png` });

await browser.close();
console.log("screenshots done");
