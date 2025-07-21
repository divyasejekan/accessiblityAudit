import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';

async function generateIndexHtml() {
  const jsonDir = './reports/json';
  const htmlDir = './reports/html';
  const indexPath = './reports/index.html';

  const files = await fs.readdir(jsonDir);

  const groups = {};

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    const jsonPath = path.join(jsonDir, file);
    const htmlFile = file.replace('.json', '.html');

    const [hostname, ...groupParts] = file.replace('.json', '').split('_');
    const groupNameRaw = groupParts.join('_') || 'Base URL';

    const groupName =
      groupNameRaw.toLowerCase() === 'root' ? 'Base URL' : groupNameRaw;

    const json = await fs.readJson(jsonPath);

    if (!groups[groupName]) groups[groupName] = [];

    for (const page of json) {
      const impacts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
      if (page.violations?.length) {
        page.violations.forEach((v) => {
          const impact = v.impact || 'unknown';
          if (impacts[impact] !== undefined) impacts[impact]++;
        });
      }

      groups[groupName].push({
        url: page.url,
        htmlLink: `html/${htmlFile}#${encodeURIComponent(page.url)}`,
        totalViolations: page.violations?.length || 0,
        impacts,
      });
    }
  }

  const rows = Object.entries(groups)
    .map(([group, urls]) => {
      const urlRows = urls
        .map(
          (u) => `
          <tr>
            <td><a href="${u.htmlLink}" target="_blank">${u.url}</a></td>
            <td>${u.totalViolations}</td>
            <td>${u.impacts.critical}</td>
            <td>${u.impacts.serious}</td>
            <td>${u.impacts.moderate}</td>
            <td>${u.impacts.minor}</td>
          </tr>
        `
        )
        .join('');

      return `
      <h2>${group}</h2>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>URL</th>
              <th>Total</th>
              <th>Critical</th>
              <th>Serious</th>
              <th>Moderate</th>
              <th>Minor</th>
            </tr>
          </thead>
          <tbody>
            ${urlRows}
          </tbody>
        </table>
      </div>`;
    })
    .join('<hr/>');

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <title>Accessibility Report Index</title>
    <style>
      body {
        font-family: Arial, sans-serif;
        padding: 20px;
        background: #f9f9f9;
        max-width: 1400px;
        margin: 0 auto;
      }
      h1 {
        color: #2c3e50;
        border-bottom: 2px solid #ddd;
      }
      h2 {
        color: #34495e;
        margin-top: 30px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 10px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.1);
      }
      th, td {
        border: 1px solid #ccc;
        padding: 6px;
        text-align: left;
        font-size: 0.9em;
      }
      th {
        background: #3498db;
        color: white;
        position: sticky;
        top: 0;
      }
      .table-wrapper {
        overflow-x: auto;
      }
      a {
        color: #2980b9;
      }
      a:hover {
        text-decoration: underline;
      }
      .instructions {
        background: #eef;
        padding: 10px;
        margin-bottom: 20px;
        border-left: 5px solid #3498db;
      }

      /* Column widths */
      th:nth-child(1), td:nth-child(1) { width: 40%; } /* URL */
      th:nth-child(2), td:nth-child(2) { width: 10%; } /* Total */
      th:nth-child(3), td:nth-child(3) { width: 10%; } /* Critical */
      th:nth-child(4), td:nth-child(4) { width: 10%; } /* Serious */
      th:nth-child(5), td:nth-child(5) { width: 10%; } /* Moderate */
      th:nth-child(6), td:nth-child(6) { width: 10%; } /* Minor */

    </style>
  </head>
  <body>
    <h1>Accessibility Report — Index</h1>

    <div class="instructions">
      <p><strong>Sharing Instructions:</strong></p>
      <ul>
        <li>To share this report with others, please <strong>zip the entire <code>reports</code> folder</strong> (including <code>index.html</code> and the <code>html/</code> folder).</li>
        <li>The recipient can extract and open <code>index.html</code> in any browser to view the report.</li>
        <li>All links on this page are relative and point to the <code>html/</code> folder.</li>
      </ul>
    </div>

    ${rows}
  </body>
  </html>
  `;

  await fs.outputFile(indexPath, html);

  console.log(chalk.green(`✅ Shareable Index report generated: ${indexPath}`));
}

generateIndexHtml().catch((err) => {
  console.error(chalk.red('❌ Failed to generate index:'), err);
  process.exit(1);
});
