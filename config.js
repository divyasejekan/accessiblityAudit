export const config = {
  languageCodes: ["en","es","fr"],
  regionCodes: ["eu", "us"],
  includeLangs: [],      // Example: ['en', 'ar']
  includeRegions: [],    // Example: ['us']
  includeUrls: [],        // empty means allow all URLs
  audit: {
    languageCodes: [], 
    maxUrlsPerGroup: 10, // Limit number of URLs to audit
    outputDir: './reports', // Output directory for audit results
    headless: true, // Puppeteer headless mode
    concurrency: 2
  }
};
