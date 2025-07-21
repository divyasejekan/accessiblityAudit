import axios from 'axios';
import fs from 'fs-extra';
import { XMLParser } from 'fast-xml-parser';
import { parse as parseUrl } from 'url';
import path from 'path';

// Load configuration
const config = await fs.readJson('./config.json');
const SITEMAP_URL = config.sitemapUrl || 'https://www.qed42.com/sitemap.xml';

// Output folder & files
const OUTPUT_DIR = './urls';
const VALID_JSON = path.join(OUTPUT_DIR, 'sitemap_valid.json');
const INVALID_JSON = path.join(OUTPUT_DIR, 'sitemap_invalid.json');
const GROUPED_JSON = path.join(OUTPUT_DIR, 'sitemap_grouped.json');

// Concurrency level for HTTP checks
const CONCURRENCY = 500;

const validUrls = new Set();
const invalidUrls = new Set();

const parser = new XMLParser();

/**
 * Check if a single URL responds with a healthy HTTP status (2xx).
 */
async function isHealthy(url) {
  try {
    const res = await axios.head(url, { timeout: 5000 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

/**
 * Check a batch of URLs concurrently and classify them.
 */
async function checkUrls(urls) {
  const tasks = urls.map(async url => {
    const ok = await isHealthy(url);
    if (ok) {
      validUrls.add(url);
      console.log(`✅ ${url}`);
    } else {
      invalidUrls.add(url);
      console.log(`❌ ${url}`);
    }
  });
  await Promise.allSettled(tasks);
}

/**
 * Recursively crawl a sitemap URL.
 * Supports both `urlset` and `sitemapindex`.
 */
async function crawlSitemap(url) {
  console.log(`🌐 Fetching: ${url}`);
  try {
    const { data } = await axios.get(url, { timeout: 15000 });
    const json = parser.parse(data);

    if (json.urlset?.url) {
      const urls = json.urlset.url.map(u => u.loc);
      console.log(`🔗 Found ${urls.length} URLs`);
      for (let i = 0; i < urls.length; i += CONCURRENCY) {
        await checkUrls(urls.slice(i, i + CONCURRENCY));
      }
      return;
    }

    if (json.sitemapindex?.sitemap) {
      const nested = json.sitemapindex.sitemap.map(s => s.loc);
      console.log(`📁 Found ${nested.length} nested sitemaps`);
      for (const s of nested) {
        await crawlSitemap(s);
      }
      return;
    }

    console.warn(`⚠️ Unknown sitemap structure in: ${url}`);
  } catch (err) {
    console.error(`❌ Failed to fetch ${url}:`, err.message);
  }
}

/**
 * Group valid URLs by hostname & section.
 */
function groupUrls(urls) {
  const grouped = {};
  for (const link of urls) {
    const { hostname, pathname } = parseUrl(link);
    const host = hostname.replace(/^www\./, '');
    const pathPart = pathname === '/' ? '' : pathname.replace(/^\/|\/$/g, '');

    const key = !pathPart
      ? 'Root'
      : pathPart.split('/').length === 1
      ? 'Landing Page'
      : capitalize(pathPart.split('/')[0]);

    grouped[host] ||= {};
    grouped[host][key] ||= [];
    grouped[host][key].push(link);
  }
  return grouped;
}

/**
 * Capitalize string and replace hyphens with spaces.
 */
function capitalize(str) {
  return str
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Main execution:
 * - crawl sitemap & validate URLs
 * - save valid & invalid lists in /urls
 * - group valid URLs & save in /urls
 */
async function main() {
  console.log(`🚀 Crawling sitemap: ${SITEMAP_URL}\n`);

  await fs.ensureDir(OUTPUT_DIR);

  await crawlSitemap(SITEMAP_URL);

  await fs.writeJson(VALID_JSON, { sitemap_valid_urls: [...validUrls] }, { spaces: 2 });
  await fs.writeJson(INVALID_JSON, { sitemap_invalid_urls: [...invalidUrls] }, { spaces: 2 });

  console.log(`\n✅ Saved ${validUrls.size} valid URLs → ${VALID_JSON}`);
  console.log(`✅ Saved ${invalidUrls.size} invalid URLs → ${INVALID_JSON}`);

  console.log(`\n📂 Grouping valid URLs...`);
  const grouped = groupUrls([...validUrls]);
  await fs.writeJson(GROUPED_JSON, grouped, { spaces: 2 });
  console.log(`✅ Grouped URLs written to: ${GROUPED_JSON}`);
}

// Run
main().then(() => {
  console.log('\n🎉 Done!');
}).catch(err => {
  console.error('❌ Unexpected error:', err);
});
