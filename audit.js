import puppeteer from 'puppeteer';
import { runAxeWithOptionalExclusions } from './excludeRegions.js';

export async function runAudit(url, wcagLevel = 'all') {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  await page.goto(url, { waitUntil: 'networkidle2', timeout: 0 });

  const violations = await runAxeWithOptionalExclusions(page, url, wcagLevel);

  await browser.close();

  return { url, violations };
}
