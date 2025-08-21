import puppeteer from "puppeteer";
import { execSync } from "child_process";
import { runAxeWithOptionalExclusions } from "./excludeRegions.js";
import { config } from "./config.js";
async function launchBrowser() {
  try {
    // First try Puppeteer’s bundled Chrome
    return await puppeteer.launch({ headless: true });
  } catch (err) {
    console.warn(":warning: Puppeteer could not find its bundled Chrome. Falling back to system Chrome/Chromium...");
    const candidates = [
      "google-chrome",
      "google-chrome-stable",
      "chromium-browser",
      "chromium",
    ];
    let chromePath = null;
    for (const cmd of candidates) {
      try {
        chromePath = execSync(`which ${cmd}`).toString().trim();
        if (chromePath) break;
      } catch {
        // ignore if command not found
      }
    }
    if (!chromePath) {
      throw new Error(
        ":x: No Chrome/Chromium installation found.\n" +
          ":point_right: Run `sudo apt install chromium -y` or `npx puppeteer browsers install chrome`."
      );
    }
    console.log(`:white_check_mark: Using system Chrome: ${chromePath}`);
    return await puppeteer.launch({
      headless: true,
      executablePath: chromePath,
    });
  }
}
export async function runAudit(url, wcagLevel = config.wcagLevel || "all") {
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle2", timeout: 0 });
  const violations = await runAxeWithOptionalExclusions(page, url, wcagLevel);
  await browser.close();
  return { url, violations };
}