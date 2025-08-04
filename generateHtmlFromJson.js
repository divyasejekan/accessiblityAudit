import fs from 'fs-extra';
import chalk from 'chalk';

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function escapeForJs(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '\\n').replace(/\r/g, '');
}

function limitContent(content, maxLength = 400) {
  if (!content) return '';
  const plain = content.replace(/\n/g, ' ').trim();
  if (plain.length <= maxLength) return `<code>${escapeHtml(plain)}</code>`;

  const short = plain.slice(0, maxLength).replace(/\s+\S*$/, '') + '…';
  return `
<code>${escapeHtml(short)}</code>
<br/>
<a href="javascript:void(0)" onclick="showPopup('<pre>${escapeForJs(content)}</pre>')">View Full</a>`;
}

function renderViolationRow(impact, v) {
  const impactClass = `impact-${impact}`;
  const node = v.nodes?.[0] || {};
  const htmlSnippet = node.html || '';
  const desc = node.failureSummary || v.description || '';
  const helpUrl = v.helpUrl || '#';
  const targets = (v.nodes || []).map(n => escapeHtml(n.target?.join(' '))).join('<br/>');

  return `
<tr class="${impactClass}">
  <td><strong>${impact.charAt(0).toUpperCase() + impact.slice(1)}</strong></td>
  <td>${escapeHtml(v.id)}</td>
  <td><code>${escapeHtml(htmlSnippet)}</code></td>
  <td>${limitContent(targets)}</td>
  <td>${escapeHtml(desc)}</td>
  <td><a href="${escapeHtml(helpUrl)}" target="_blank">Help</a></td>
</tr>`;
}

function renderResultsArray(results) {
  return results.map((result, idx) => renderResult(result, idx)).join('\n');
}

function renderResult(result, idx) {
  const url = result.url || '(no url)';
  const violations = Array.isArray(result.violations) ? result.violations : [];

  if (!violations.length) {
    return `
<section id="${encodeURIComponent(url)}">
  <h3>${idx + 1}. 🔗 <a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a></h3>
  <p class="no-violations">✅ No accessibility violations found.</p>
</section>`;
  }

  const groups = { critical: [], serious: [], moderate: [], minor: [], unknown: [] };
  violations.forEach(v => {
    const impact = (v.impact || 'unknown').toLowerCase();
    if (groups[impact]) groups[impact].push(v);
    else groups.unknown.push(v);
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

// Render nested groups recursively
function renderGroupedResults(obj, level = 1) {
  return Object.entries(obj).map(([groupName, val]) => {
    if (Array.isArray(val)) {
      return `<h${level}>Group: ${escapeHtml(groupName)}</h${level}>\n${renderResultsArray(val)}`;
    } else if (typeof val === 'object' && val !== null) {
      return `<h${level}>Group: ${escapeHtml(groupName)}</h${level}>\n${renderGroupedResults(val, level + 1)}`;
    }
    return '';
  }).join('\n');
}

export async function generateHtmlFromJson(jsonPath, outputHtmlPath, groupName = '') {
  try {
    const results = await fs.readJson(jsonPath);

    const title = `Accessibility Report${groupName ? `: ${groupName}` : ''}`;
    const heading = `Accessibility Report — <span class="group-name">${escapeHtml(groupName)}</span>`;

    let content = '';
    if (typeof results === 'object' && results !== null) {
      content = renderGroupedResults(results);
    } else {
      content = `<p>No valid results found.</p>`;
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
body { font-family: Arial, sans-serif; padding: 20px; background: #f9f9f9; color: #333; }
h1, h2, h3, h4, h5, h6 { color: #2c3e50; }
.no-violations { color: green; font-weight: bold; }
table { width: 100%; border-collapse: collapse; margin-top: 10px; }
th, td { border: 1px solid #ccc; padding: 4px; font-size: 0.9em; word-break: break-word; }
th { background: #3498db; color: white; }
tr.impact-critical { background: #f8d7da; }
tr.impact-serious { background: #f5c6cb; }
tr.impact-moderate { background: #fff3cd; }
tr.impact-minor { background: #d1ecf1; }
tr.impact-unknown { background: #eee; }
details summary { cursor: pointer; background: #ecf0f1; padding: 4px; border-radius: 3px; }
section { margin-bottom: 2em; }
a { color: #2980b9; text-decoration: none; }
a:hover { text-decoration: underline; }
#popupOverlay { display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:1000; }
#popupContent { position:absolute; top:50%; left:50%; transform: translate(-50%, -50%); background:#fff; padding:20px; max-width:90%; max-height:80%; overflow:auto; border-radius: 8px; box-shadow: 0 0 10px #000; }
#popupClose { position:absolute; top:10px; right:15px; cursor:pointer; font-weight:bold; font-size:18px; }
code { background: #eee; padding: 2px 4px; border-radius: 3px; font-family: monospace; font-size: 0.9em; }
.table-wrapper { overflow-x:auto; }
</style>
</head>
<body>
<h1>${heading}</h1>
${content}

<div id="popupOverlay" onclick="hidePopup()">
  <div id="popupContent">
    <span id="popupClose" onclick="hidePopup()">×</span>
    <div id="popupInner"></div>
  </div>
</div>

<script>
function showPopup(html) {
  document.getElementById('popupInner').innerHTML = html;
  document.getElementById('popupOverlay').style.display = 'block';
}

function hidePopup() {
  document.getElementById('popupOverlay').style.display = 'none';
}
</script>

</body>
</html>`;

    await fs.outputFile(outputHtmlPath, html);
    console.log(chalk.green(`✅ HTML report generated: ${outputHtmlPath}`));
  } catch (err) {
    console.error('❌ Error generating HTML:', err);
  }
}
