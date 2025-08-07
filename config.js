export const config = {
  sitemapUrl: "https://www.qed42.com/sitemap.xml",
  languageCodes: [], // Example: ['en', 'ar']
  regionCodes: [], // Example: ['eu', 'us']
  includeLangs: [],      // Example: ['en', 'ar']
  includeRegions: [],    // Example: ['us']
  includeUrls: [],        // empty means allow all URLs
  audit: {
    languageCodes: [], 
    maxUrlsPerGroup: 1, // Limit number of URLs per group to audit
    outputDir: './reports', // Output directory for audit results
    headless: true, // Puppeteer headless mode
    concurrency: 2
  }
};
