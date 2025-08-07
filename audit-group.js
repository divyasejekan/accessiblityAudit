import fs from 'fs-extra';
import path from 'path';
import minimist from 'minimist';
import cliProgress from 'cli-progress';
import { generateHtmlFromJson } from './generateHtmlFromJson.js';
import { runAudit } from './audit.js';
import { config } from './config.js';

const argv = minimist(process.argv.slice(2));
const groupsToAuditRaw = argv.groups || '';
const groupsToAudit = groupsToAuditRaw
  ? groupsToAuditRaw.split(',').map(g => g.trim().toLowerCase())
  : null;

const maxUrlsPerGroup = config.audit.maxUrlsPerGroup || 10;
const groupedPath = path.resolve('./urls/group_1.json');
const outputDir = path.resolve('./reports');
const outputJsonPath = path.join(outputDir, 'audit-report.json');
const outputHtmlPath = path.join(outputDir, 'audit-report.html');

async function auditGroupedUrls(grouped, maxUrlsPerGroup, groupsToAudit = null) {
  const results = {};
  let totalUrls = 0;

  // Count total URLs
  function countUrls(pointer) {
    for (const key in pointer) {
      if (groupsToAudit && !groupsToAudit.includes(key.toLowerCase())) continue;
      const value = pointer[key];
      if (typeof value === 'string') totalUrls++;
      else if (Array.isArray(value)) totalUrls += Math.min(value.length, maxUrlsPerGroup);
      else if (typeof value === 'object' && value !== null) countUrls(value);
    }
  }

  countUrls(grouped);
  

  const progressBar = new cliProgress.SingleBar({
    format: 'Auditing |{bar}| {value}/{total} URLs',
    hideCursor: true,
  }, cliProgress.Presets.shades_classic);

  progressBar.start(totalUrls, 0);

  // Recursively audit
  async function recurse(pointer, pathStack = []) {
    for (const key in pointer) {
      if (groupsToAudit && !groupsToAudit.includes(key.toLowerCase())) continue;

      const value = pointer[key];
      const groupKey = [...pathStack, key].join('/');

      if (typeof value === 'string') {
        results[groupKey] = results[groupKey] || [];
        if (results[groupKey].length >= maxUrlsPerGroup) continue;

        const res = await runAudit(value);
        results[groupKey].push(res);
        progressBar.increment();

      } else if (Array.isArray(value)) {
        results[groupKey] = results[groupKey] || [];

        for (const url of value) {
          if (results[groupKey].length >= maxUrlsPerGroup) break;

          const res = await runAudit(url);
          results[groupKey].push(res);
          progressBar.increment();
        }

      } else if (typeof value === 'object' && value !== null) {
        await recurse(value, [...pathStack, key]);
      }
    }
  }

  await recurse(grouped);
  progressBar.stop();

  return results;
}

async function main() {
  try {
    const grouped = await fs.readJson(groupedPath);
    await fs.ensureDir(outputDir);

    if (!groupsToAudit) {
      console.log('▶️  Auditing all groups\n');
    } else {
      console.log(`▶️  Filtering audit to groups: ${JSON.stringify(groupsToAudit)}\n`);
    }

    const auditResults = await auditGroupedUrls(grouped, maxUrlsPerGroup, groupsToAudit);

    await fs.writeJson(outputJsonPath, auditResults, { spaces: 2 });
    console.log(`✅ JSON report saved: ${outputJsonPath}`);

    await generateHtmlFromJson(outputJsonPath, outputHtmlPath);
    console.log(`✅ HTML report generated at: ${outputHtmlPath}`);

  } catch (err) {
    console.error('❌ Error in audit process:', err);
  }
}

main();
