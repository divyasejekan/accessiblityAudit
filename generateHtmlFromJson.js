import fs from 'fs-extra';

/**
 * Generate a merged, severity-sorted HTML accessibility report.
 * @param {string} jsonPath 
 * @param {string} outputHtmlPath 
 * @param {object} config 
 */
export async function generateHtmlFromJson(jsonPath, outputHtmlPath, config = {}) {
  const raw = await fs.readJson(jsonPath);
  const mergedGroups = {};

  const isFlatStructure = Object.values(raw).every(
    val => Array.isArray(val) || (typeof val === 'object' && val?.url)
  );

  // Walk deeply and flatten with region/language awareness
  function walk(obj, path = []) {
    for (const key in obj) {
      const value = obj[key];
      if (Array.isArray(value)) {
        const groupKey = key;
        if (!mergedGroups[groupKey]) mergedGroups[groupKey] = [];

        for (const item of value) {
          const [region, language] = path;
          const entry = { ...item };
          if (region) entry.region = region;
          if (language) entry.language = language;
          mergedGroups[groupKey].push(entry);
        }
      } else if (typeof value === 'object') {
        walk(value, [...path, key]);
      }
    }
  }

  walk(raw);

  const title = `Accessibility Report`;
  const heading = `Accessibility Audit Report`;

  // Group by last segment
  const groupedByLastSegment = {};
  const groupSources = {};

  for (const [originalName, results] of Object.entries(mergedGroups)) {
    const normalized = originalName.split('/').pop();
    if (!groupedByLastSegment[normalized]) {
      groupedByLastSegment[normalized] = [];
      groupSources[normalized] = new Set();
    }
    groupedByLastSegment[normalized] = groupedByLastSegment[normalized].concat(results);
    groupSources[normalized].add(originalName);
  }

  const content = Object.entries(groupedByLastSegment).map(([groupName, results]) => {
    const displayName = titleCase(groupName);
    const originalSources = Array.from(groupSources[groupName])
      .map(s => `<code>${escapeHtml(s)}</code>`).join(', ');

    return `
<h2>📂 Group: ${escapeHtml(displayName)}</h2>
${renderResultsArray(results)}
<p><em>🔗 Merged from: ${originalSources}</em></p>
`;
  }).join('\n');

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${title}</title>
<style>
  body { font-family: Arial; padding: 20px; background: #f5f5f5; color: #333; }
  h1, h2 { color: #2c3e50; }
  .no-violations { color: green; font-weight: bold; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
    table-layout: fixed;
  }
  th, td {
    border: 1px solid #ccc;
    padding: 6px;
    font-size: 0.9em;
    vertical-align: top;
    word-break: break-word;
    overflow-wrap: break-word;
    white-space: normal;
  }
  th {
    background: #3498db;
    color: white;
  }
  tr.impact-critical { background: #f8d7da; }
  tr.impact-serious { background: #f5c6cb; }
  tr.impact-moderate { background: #fff3cd; }
  tr.impact-minor { background: #d1ecf1; }
  tr.impact-unknown { background: #eee; }
  details summary { cursor: pointer; padding: 6px; background: #ecf0f1; }

  #popupOverlay {
    display: none;
    position: fixed;
    z-index: 9999;
    left: 0; top: 0; width: 100%; height: 100%;
    background-color: rgba(0,0,0,0.5);
  }
  #popupContent {
    background: white;
    border-radius: 8px;
    max-width: 600px;
    max-height: 70vh;
    margin: 5% auto;
    padding: 20px;
    overflow-y: auto;
    box-shadow: 0 0 15px rgba(0,0,0,0.3);
    position: relative;
    font-family: monospace;
    white-space: pre-wrap;
    word-break: break-word;
  }
  #popupClose {
    position: absolute;
    top: 10px;
    right: 15px;
    font-size: 18px;
    font-weight: bold;
    color: #999;
    cursor: pointer;
  }
  #popupClose:hover {
    color: #333;
  }
  .view-more-link {
    color: #2980b9;
    cursor: pointer;
    text-decoration: underline;
    font-weight: bold;
  }
</style>
</head>
<body>
<h1>${heading}</h1>
${content}

<div id="popupOverlay">
  <div id="popupContent">
    <span id="popupClose">&times;</span>
    <div id="popupText"></div>
  </div>
</div>

<script>
  const popupOverlay = document.getElementById('popupOverlay');
  const popupText = document.getElementById('popupText');
  const popupClose = document.getElementById('popupClose');

  function closePopup() {
    popupOverlay.style.display = 'none';
    popupText.textContent = '';
  }

  popupClose.addEventListener('click', closePopup);

  popupOverlay.addEventListener('click', (e) => {
    if (e.target === popupOverlay) {
      closePopup();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    const links = document.querySelectorAll('.view-more-link');
    links.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const fullText = link.getAttribute('data-fulltext') || '';
        popupText.textContent = fullText;
        popupOverlay.style.display = 'block';
      });
    });
  });
</script>
</body>
</html>`;

  await fs.outputFile(outputHtmlPath, html);
}

function renderResultsArray(results) {
  return results.map((result, i) => renderResult(result, i)).join('\n');
}

function renderResult(result, idx) {
  const url = result.url || 'Unknown URL';
  const violations = Array.isArray(result.violations) ? result.violations : [];

  if (violations.length === 0) {
    return `<section>
<details open>
<summary><strong>${idx + 1}. 🔗 <a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a> (0 violations)</strong></summary>
<div style="padding: 10px;">
  <p class="no-violations">✅ No accessibility violations found.</p>
</div>
</details>
</section>`;
  }

  const severityOrder = ['critical', 'serious', 'moderate', 'minor', 'unknown'];

  const sorted = [...violations].sort((a, b) => {
    const aIndex = severityOrder.indexOf((a.impact || 'unknown').toLowerCase());
    const bIndex = severityOrder.indexOf((b.impact || 'unknown').toLowerCase());
    return aIndex - bIndex;
  });

  const rows = sorted.map(v => {
    const impact = v.impact || 'unknown';
    const impactClass = `impact-${impact.toLowerCase()}`;
    const html = v.nodes?.[0]?.html || '';
    const desc = v.description || v.nodes?.[0]?.failureSummary || '';
    const help = v.helpUrl || '';
    const id = v.id || '';
    const targetsRaw = (v.nodes || []).map(n => (n.target || []).join(' ')).join('\n');

    const trimmedTargets = trimText(targetsRaw, 500);
    const isTrimmed = targetsRaw.length > 500;

    const targetsCell = isTrimmed
      ? `<span>${escapeHtml(trimmedTargets)}... </span><a href="#" class="view-more-link" data-fulltext="${escapeHtml(targetsRaw)}">View more</a>`
      : `<span>${escapeHtml(targetsRaw)}</span>`;

    return `<tr class="${impactClass}">
      <td><strong>${capitalize(impact)}</strong></td>
      <td>${escapeHtml(id)}</td>
      <td><code>${escapeHtml(html)}</code></td>
      <td>${targetsCell}</td>
      <td>${escapeHtml(desc)}</td>
      <td><a href="${escapeHtml(help)}" target="_blank">Help</a></td>
    </tr>`;
  }).join('\n');

  return `<section>
<details ${idx === 0 ? 'open' : ''}>
<summary><strong>${idx + 1}. 🔗 <a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a> (${violations.length} violations)</strong></summary>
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
    ${rows}
  </tbody>
</table>
</details>
</section>`;
}

function escapeHtml(str = '') {
  return str.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  }[c]));
}

function capitalize(str = '') {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function titleCase(str = '') {
  return str
    .toLowerCase()
    .split(/[\s-_]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function trimText(text, maxLength) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength);
}