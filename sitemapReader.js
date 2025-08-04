import axios from 'axios';
import fs from 'fs-extra';
import { XMLParser } from 'fast-xml-parser';
import path from 'path';

const config = await fs.readJson('./config.json');

// read sitemap URL(s) from config
const SITEMAP_URLS = Array.isArray(config.sitemapUrl)
  ? config.sitemapUrl
  : [config.sitemapUrl];

const OUTPUT_DIR = './urls';
const VALID_JSON = path.join(OUTPUT_DIR, 'sitemap_valid.json');
const INVALID_JSON = path.join(OUTPUT_DIR, 'sitemap_invalid.json');

const CONCURRENCY = 5;

const validUrls = new Set();
const invalidUrls = new Set();

const parser = new XMLParser({ ignoreAttributes: false });

/**
 * Check if a URL responds with HTTP 2xx.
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
 * Validate a batch of URLs concurrently.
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
 * Recursively crawl a sitemap URL (handles sitemapindex & urlset).
 */
async function crawlSitemap(url) {
  console.log(`🌐 Fetching sitemap: ${url}`);
  try {
    const { data } = await axios.get(url, { timeout: 15000 });
    const json = parser.parse(data);

    if (json.sitemapindex?.sitemap) {
      const nested = json.sitemapindex.sitemap;
      const sitemapUrls = Array.isArray(nested) ? nested : [nested];
      console.log(`📁 Found ${sitemapUrls.length} nested sitemaps`);
      for (const s of sitemapUrls) {
        if (s.loc) await crawlSitemap(s.loc);
      }
      return;
    }

    if (json.urlset?.url) {
      const urls = new Set();
      const entries = Array.isArray(json.urlset.url) ? json.urlset.url : [json.urlset.url];

      for (const entry of entries) {
        if (entry.loc) urls.add(entry.loc);

        const alternates = entry['xhtml:link'] || entry['link'];
        if (alternates) {
          const links = Array.isArray(alternates) ? alternates : [alternates];
          links.forEach(a => {
            if (a['@_href']) urls.add(a['@_href']);
          });
        }
      }

      console.log(`🔗 Found ${urls.size} unique URLs in this sitemap`);
      const urlList = Array.from(urls);

      for (let i = 0; i < urlList.length; i += CONCURRENCY) {
        await checkUrls(urlList.slice(i, i + CONCURRENCY));
      }
      return;
    }

    console.warn(`⚠️ Unknown sitemap structure at: ${url}`);
  } catch (err) {
    console.error(`❌ Failed to fetch ${url}:`, err.message);
  }
}

/**
 * Main
 */
async function main() {
  console.log(`🚀 Starting crawl for sitemap(s):\n${SITEMAP_URLS.join('\n')}\n`);

  await fs.ensureDir(OUTPUT_DIR);

  for (const sitemapUrl of SITEMAP_URLS) {
    await crawlSitemap(sitemapUrl);
  }

  await fs.writeJson(VALID_JSON, { sitemap_valid_urls: [...validUrls] }, { spaces: 2 });
  await fs.writeJson(INVALID_JSON, { sitemap_invalid_urls: [...invalidUrls] }, { spaces: 2 });

  console.log(`\n✅ Saved ${validUrls.size} valid URLs → ${VALID_JSON}`);
  console.log(`✅ Saved ${invalidUrls.size} invalid URLs → ${INVALID_JSON}`);
}

main()
  .then(() => console.log('\n🎉 Done!'))
  .catch(err => console.error('❌ Unexpected error:', err));
