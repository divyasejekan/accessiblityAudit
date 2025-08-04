import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import { generateHtmlFromJson } from './generateHtmlFromJson.js';

/**
 * Writes the audit results as JSON + HTML reports.
 *
 * @param {string} hostname - Host name of the site
 * @param {string} groupName - Group name of the URLs
 * @param {Array|Object} results - Array or Object of audit results
 */
export async function writeJsonReport(hostname, groupName, results) {
  const baseName = `${sanitize(hostname)}_${sanitize(groupName)}`;

  const reportsBaseDir = './reports';
  const jsonDir = path.join(reportsBaseDir, 'json');
  const htmlDir = path.join(reportsBaseDir, 'html');

  const jsonPath = path.join(jsonDir, `${baseName}.json`);
  const htmlPath = path.join(htmlDir, `${baseName}.html`);

  // ensure both dirs exist
  await fs.ensureDir(jsonDir);
  await fs.ensureDir(htmlDir);

  // Write JSON
  await fs.writeJson(jsonPath, results, { spaces: 2 });
  console.log(chalk.green(`📄 JSON report saved: ${jsonPath}`));

  // Generate HTML using the JSON file & save in html/
  await generateHtmlFromJson(jsonPath, htmlPath, groupName);
}

/**
 * Sanitizes file names.
 */
function sanitize(name) {
  if (typeof name !== 'string') name = String(name);
  return name.replace(/[^\w\d_-]/g, '_');
}
