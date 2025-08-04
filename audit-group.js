import puppeteer from 'puppeteer';
import { AxePuppeteer } from '@axe-core/puppeteer';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { generateHtmlFromJson } from './generateHtmlFromJson.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const groupedPath = path.join(__dirname, './urls/group_2.json');  // your grouped URL input JSON
const outputDir = path.join(__dirname, config.audit.outputDir); // output folder from config
const outputJsonPath = path.join(outputDir, './audit-report.json'); // single combined JSON report
const outputHtmlPath = path.join(outputDir, './audit-report.html'); // generated HTML report path

const { maxUrlsPerGroup, headless } = config.audit;

async function auditUrl(url) {
  const browser = await puppeteer.launch({ headless });
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    const results = await new AxePuppeteer(page).analyze();
    await browser.close();
    return { url, ...results };
  } catch (err) {
    await browser.close();
    return { url, error: err.message };
  }
}

// Recursive audit for grouped URLs with limit per group
async function auditGroupedUrls(grouped, maxUrlsPerGroup) {
  const results = {};

  async function recurse(pointer, pathStack = []) {
    for (const key in pointer) {
      const value = pointer[key];

      if (typeof value === 'string') {
        // Single URL string
        const groupKey = pathStack.join('/');
        results[groupKey] = results[groupKey] || [];
        if (results[groupKey].length >= maxUrlsPerGroup) continue;

        const res = await auditUrl(value);
        results[groupKey].push(res);
        console.log(`✅ Audited [${groupKey}]: ${value}`);
      } 
      else if (Array.isArray(value)) {
        // Array of URLs
        const groupKey = [...pathStack, key].join('/');
        results[groupKey] = results[groupKey] || [];

        for (let i = 0; i < value.length; i++) {
          if (results[groupKey].length >= maxUrlsPerGroup) break;

          const url = value[i];
          const res = await auditUrl(url);
          results[groupKey].push(res);
          console.log(`✅ Audited [${groupKey}]: ${url}`);
        }
      } 
      else if (typeof value === 'object' && value !== null) {
        // Nested group - recurse deeper
        await recurse(value, [...pathStack, key]);
      }
    }
  }

  await recurse(grouped);
  return results;
}

async function main() {
  try {
    const grouped = await fs.readJson(groupedPath);
    await fs.ensureDir(outputDir);

    const auditResults = await auditGroupedUrls(grouped, maxUrlsPerGroup);

    // Save combined JSON report
    await fs.writeJson(outputJsonPath, auditResults, { spaces: 2 });
    console.log(`\n✅ Combined JSON audit report saved at: ${outputJsonPath}`);

    // Generate HTML report from combined JSON
    await generateHtmlFromJson(outputJsonPath, outputHtmlPath);
  } catch (err) {
    console.error('❌ Error in audit process:', err);
  }
}

main();
