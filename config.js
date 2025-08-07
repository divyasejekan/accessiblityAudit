export const config = {
  sitemapUrl: "https://www.qed42.com/sitemap.xml",
  reportHeading: "Accessibility Audit Report for QED42",
  wcagLevel: "wcag2.1aa", // Options: 'wcag2a', 'wcag2.1aa', 'wcag2aaa'
  generatedBy: "QA Team",
  environment: "Prod",
  logoPath: "https://cdn.prod.website-files.com/647068d3c7b3fbdedc13dd4f/64706a449be7214cf9a72772_QED42%20logo.svg",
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
