export const config = {
  languageCodes: ["en", "fr", "es"],
  regionCodes: ["eu", "us"],
  includeLangs: [],      // Example: ['en', 'ar']
  includeRegions: [],    // Example: ['us']
  includeUrls: []   ,     // Example: ['https://www.qed42.com/us/en/about']
  audit: {
    languageCodes: ["en", "fr", "es"], 
    maxUrlsPerGroup: 1, // Limit number of URLs to audit
    outputDir: './reports', // Output directory for audit results
    headless: true // Puppeteer headless mode
  }
};
