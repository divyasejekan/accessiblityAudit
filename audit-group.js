import { runAudit } from './audit.js';
import { writeJsonReport } from './writeJsonReport.js';
import chalk from 'chalk';
import fs from 'fs-extra';
import pLimit from 'p-limit';
import os from 'os';
import cliProgress from 'cli-progress';

const CONFIG_PATH = './config.json';
const DEFAULT_URLS_FILE = './urls/sitemap_grouped.json';
const JSON_REPORT_DIR = './reports/json';
const HTML_REPORT_DIR = './reports/html';

const config = await loadConfig(CONFIG_PATH);

const urlsFile = config.sitemapGroupedFile || DEFAULT_URLS_FILE;
const urlsPerGroup = config.urlsPerGroup ?? 10;
const wcagLevel = config.wcagLevel || 'all';
const concurrency = config.concurrency ?? Math.min(os.cpus().length, 8);

await fs.ensureDir(JSON_REPORT_DIR);
await fs.ensureDir(HTML_REPORT_DIR);

console.log(chalk.blue('\n🚀 Starting Accessibility Audit by Group\n'));
console.log(chalk.green(`🖥 CPU cores: ${os.cpus().length} → concurrency limit: ${concurrency}`));
console.log(chalk.green(`📝 WCAG Level: ${wcagLevel}`));

const grouped = await fs.readJson(urlsFile);

for (const [hostname, hostGroups] of Object.entries(grouped)) {
  for (const [groupName, urls] of Object.entries(hostGroups)) {
    if (!urls?.length) continue;

    const sampleUrls = shuffle(urls).slice(0, urlsPerGroup);
    const limit = pLimit(concurrency);

    console.log(
      chalk.yellow(
        `\n🔍 Auditing Group: ${hostname} / ${groupName} → ${sampleUrls.length} URLs`
      )
    );

    const progressBar = new cliProgress.SingleBar({
      format: `${chalk.cyan('{groupName}')} |{bar}| {percentage}% || {value}/{total} || {url}`,
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
      hideCursor: true
    });

    progressBar.start(sampleUrls.length, 0, { url: '', groupName });

    const results = [];

    await Promise.all(
      sampleUrls.map((url) =>
        limit(async () => {
          const result = await runAudit(url, wcagLevel).catch((err) => {
            console.error(chalk.red(`❌ Error auditing ${url}:`), err.message);
            return { url, error: err.message };
          });
          progressBar.increment(1, { url });
          results.push(result);
        })
      )
    );

    progressBar.stop();

    await writeJsonReport(hostname, groupName, results);
  }
}

console.log(chalk.blue('\n✅ All group audits complete.'));
console.log(chalk.green(`📄 JSON reports: ${JSON_REPORT_DIR}`));
console.log(chalk.green(`📄 HTML reports: ${HTML_REPORT_DIR}`));

// ---------------------
// Utility functions
// ---------------------

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function loadConfig(file) {
  try {
    const cfg = await fs.readJson(file);
    return cfg;
  } catch (err) {
    console.warn(chalk.yellow(`⚠️ Failed to load config at ${file}, using defaults.`));
    return {};
  }
}
