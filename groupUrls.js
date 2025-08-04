import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputPath = path.join(__dirname, './urls/sitemap_valid_3.json');
const outputPath = path.join(__dirname, './urls/group_4.json');

function isIncluded(url, lang, region) {
  const { includeLangs, includeRegions, includeUrls } = config;

  if (includeUrls.length && !includeUrls.includes(url)) return false;
  if (lang && includeLangs.length && !includeLangs.includes(lang)) return false;
  if (region && includeRegions.length && !includeRegions.includes(region)) return false;

  return true;
}

function groupUrls(urls) {
  const grouped = {};

  for (const url of urls) {
    try {
      const { pathname } = new URL(url);
      const parts = pathname.replace(/^\/|\/$/g, '').split('/').filter(Boolean);

      if (parts.length === 0) {
        grouped.home = url;
        continue;
      }

      let region = null;
      let lang = null;
      let baseIndex = 0;

      if (config.regionCodes.includes(parts[0])) {
        region = parts[0];
        baseIndex++;
      }

      if (parts[baseIndex] && config.languageCodes.includes(parts[baseIndex])) {
        lang = parts[baseIndex];
        baseIndex++;
      }

      // Filter out if not included
      if (!isIncluded(url, lang, region)) continue;

      // Grouping logic
      let pointer = grouped;

      if (region) {
        pointer[region] = pointer[region] || {};
        pointer = pointer[region];
      }

      if (lang) {
        pointer[lang] = pointer[lang] || {};
        pointer = pointer[lang];
      }

      const remaining = parts.slice(baseIndex);

      if (remaining.length === 0) {
        pointer.home = url;
      } else if (remaining.length === 1) {
        pointer['Landing Page'] = pointer['Landing Page'] || [];
        pointer['Landing Page'].push(url);
      } else {
        const group = remaining[0];
        pointer[group] = pointer[group] || [];
        pointer[group].push(url);
      }

    } catch (err) {
      console.warn(`⚠️ Invalid URL skipped: ${url}`);
    }
  }

  return grouped;
}

async function run() {
  try {
    const data = await fs.readJson(inputPath);
    const urls = data.urls || [];

    const grouped = groupUrls(urls);
    await fs.writeJson(outputPath, grouped, { spaces: 2 });
    console.log('✅ Grouped URL output written to:', outputPath);
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

run();
