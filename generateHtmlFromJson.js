import fs from 'fs-extra';
import chalk from 'chalk';

export async function generateHtmlFromJson(jsonPath, outputHtmlPath, groupName = '') {
  const results = await fs.readJson(jsonPath);

  const displayGroupName =
    groupName.toLowerCase() === 'root' ? 'Base URL' : groupName;

  const title = `Accessibility Report${displayGroupName ? `: ${displayGroupName}` : ''}`;
  const heading = `Accessibility Report — <span class="group-name">${escapeHtml(displayGroupName || '')}</span>`;

  const rows = results.map((result, idx) => renderResult(result, idx)).join('');

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<style>
html, body {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  margin: 0;
  padding: 20px 50px;
  background: #f9f9f9;
  color: #333;
}
h1 {
  color: #2c3e50;
  border-bottom: 2px solid #ddd;
  padding-bottom: 5px;
}
h2 {
  color: #34495e;
}
.no-violations {
  color: green;
  font-weight: bold;
}
code {
  background: #f0f0f0;
  padding: 2px 4px;
  border-radius: 3px;
  word-break: break-word;
}
.table-wrapper {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 10px;
  box-shadow: 0 2px 6px rgba(0,0,0,0.1);
}
th {
  background: #3498db;
  color: white;
  font-weight: bold;
  padding: 6px;
  position: sticky;
  top: 0;
  z-index: 1;
}
td, th {
  border: 1px solid #ccc;
  padding: 6px;
  vertical-align: top;
  font-size: 0.9em;
  word-wrap: break-word;
}
tr.impact-critical { background: #f8d7da; }
tr.impact-serious { background: #f5c6cb; }
tr.impact-moderate { background: #fff3cd; }
tr.impact-minor { background: #d1ecf1; }
tr.impact-unknown { background: #eee; }

/* Column widths */
th:nth-child(1), td:nth-child(1) { width: 10%; }
th:nth-child(2), td:nth-child(2) { width: 10%; }
th:nth-child(3), td:nth-child(3) { width: 25%; }
th:nth-child(4), td:nth-child(4) { width: 25%; }
th:nth-child(5), td:nth-child(5) { width: 20%; }
th:nth-child(6), td:nth-child(6) { width: 10%; }

details summary {
  cursor: pointer;
  background: #ecf0f1;
  padding: 8px;
  border-radius: 3px;
  margin-bottom: 5px;
}
section {
  margin-bottom: 2em;
  border-bottom: 1px solid #ddd;
  padding-bottom: 1em;
}
a {
  color: #2980b9;
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
}
@media (max-width: 768px) {
  table, thead, tbody, th, td, tr {
    font-size: 0.8em;
  }
}

/* Popup styles */
#popupOverlay {
  display: none;
  position: fixed;
  top: 0; left: 0;
  width: 100%; height: 100%;
  background: rgba(0,0,0,0.5);
  z-index: 999;
}
#popupContent {
  display: none;
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  border: 1px solid #ccc;
  padding: 20px;
  max-height: 80%;
  overflow: auto;
  z-index: 1000;
  max-width: 95%;
  width: 60%;
}
</style>
</head>
<body>
<h1>${heading}</h1>

${rows}

<div id="popupOverlay"></div>
<div id="popupContent"></div>

<script>
function showPopup(content) {
  document.getElementById('popupContent').innerHTML = content;
  document.getElementById('popupOverlay').style.display = 'block';
  document.getElementById('popupContent').style.display = 'block';
}
function hidePopup() {
  document.getElementById('popupOverlay').style.display = 'none';
  document.getElementById('popupContent').style.display = 'none';
}
document.getElementById('popupOverlay').addEventListener('click', hidePopup);
</script>

</body>
</html>`;

  await fs.outputFile(outputHtmlPath, html);
  console.log(chalk.green(`✅ HTML report generated: ${outputHtmlPath}`));
}

// 🔷 Render a single result block
function renderResult(result, idx) {
  const url = result.url || '(no url)';
  const violations = Array.isArray(result.violations) ? result.violations : [];

  if (!violations.length) {
    return `
<section id="${encodeURIComponent(url)}">
  <h2>${idx + 1}. 🔗 <a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a></h2>
  <p class="no-violations">✅ No accessibility violations found.</p>
</section>`;
  }

  const groups = {
    critical: [], serious: [], moderate: [], minor: [], unknown: []
  };

  violations.forEach(v => {
    const impact = (v.impact || 'unknown').toLowerCase();
    if (groups[impact] !== undefined) {
      groups[impact].push(v);
    } else {
      groups.unknown.push(v);
    }
  });

  const impactOrder = ['critical', 'serious', 'moderate', 'minor', 'unknown'];

  const allRows = impactOrder
    .flatMap(impact => groups[impact].map(v => renderViolationRow(impact, v)))
    .join('');

  return `
<section id="${encodeURIComponent(url)}">
<details ${idx === 0 ? 'open' : ''}>
<summary><strong>${idx + 1}. 🔗 <a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a> (${violations.length} violations)</strong></summary>

<div class="table-wrapper">
<table>
<thead>
<tr>
  <th>Impact</th>
  <th>Issue Type</th>
  <th>HTML Snippet</th>
  <th>Targets</th>
  <th>Description</th>
  <th>Help</th>
</tr>
</thead>
<tbody>
${allRows}
</tbody>
</table>
</div>

</details>
</section>`;
}

// 🔷 Render a single violation row
function renderViolationRow(impact, v) {
  const impactClass = `impact-${impact}`;
  const node = v.nodes?.[0] || {};
  const htmlSnippet = node.html || '';
  const desc = node.failureSummary || v.description || '';
  const helpUrl = v.helpUrl || '#';

  const targetsArr =
    (v.nodes || []).map(n => escapeHtml(n.target?.join(' '))) || [];

  const targetsJoined = targetsArr.join('<br/>');

  // HTML snippet → no limit
  const htmlDisplay = `<code>${escapeHtml(htmlSnippet)}</code>`;

  // Targets → limit if too long
  const targetsDisplay = limitContent(targetsJoined);

  return `
<tr class="${impactClass}">
  <td><strong>${impact.charAt(0).toUpperCase() + impact.slice(1)}</strong></td>
  <td>${escapeHtml(v.id)}</td>
  <td>${htmlDisplay}</td>
  <td>${targetsDisplay}</td>
  <td>${escapeHtml(desc)}</td>
  <td><a href="${escapeHtml(helpUrl)}" target="_blank">Help</a></td>
</tr>`;
}

// 🔷 Limit content and show popup if too long
function limitContent(content, maxLength = 400) {
  if (!content) return '';

  const plain = content.replace(/\n/g, ' ').trim();

  let short = plain;

  if (plain.length > maxLength) {
    // Try to trim at a word boundary
    let cutoff = plain.lastIndexOf(' ', maxLength);
    if (cutoff < 50) cutoff = maxLength; // fallback
    short = plain.substring(0, cutoff).trim() + '…';
  }

  const shortEscaped = escapeHtml(short);
  const fullForModal = escapeForJs(content);

  if (plain.length <= maxLength) {
    return `<code>${escapeHtml(plain)}</code>`;
  } else {
    return `
      <code>${shortEscaped}</code>
      <br/>
      <a href="javascript:void(0)" onclick="showPopup('<pre>${fullForModal}</pre>')">View Full</a>
    `;
  }
}

// 🔷 Escape HTML safely
function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// 🔷 Escape content for JS modal
function escapeForJs(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');
}
