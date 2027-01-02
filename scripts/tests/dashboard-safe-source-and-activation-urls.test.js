const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '../../dashboard/app.js'), 'utf8');

function extractFunction(name) {
  const start = src.indexOf(`function ${name}(`);
  if (start === -1) throw new Error(`Function not found: ${name}`);
  let parenDepth = 0; let i0 = src.indexOf('(', start); for (; i0 < src.length; i0++) { if (src[i0] === '(') parenDepth++; else if (src[i0] === ')') { parenDepth--; if (parenDepth === 0) break; } } const braceStart = src.indexOf('{', i0);
  let depth = 0;
  for (let i = braceStart; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed function: ${name}`);
}

const escapeHTML = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const sandbox = {
  URL,
  escapeHTML,
  selectOptions: () => '',
  timeAgo: () => 'just now',
  empty: (msg) => `<div class="empty">${escapeHTML(msg)}</div>`,
  $: (sel) => {
    if (sel === '#channel-snapshot') return sandbox.container;
    if (sel === '#channel-snapshot-note') return sandbox.note;
    if (sel === '#channel-snapshot-title') return sandbox.title;
    return null;
  },
  container: { innerHTML: '' },
  note: { textContent: '' },
  title: { textContent: '' },
};

const code = [
  src.includes('function safeLinkHref(') ? extractFunction('safeLinkHref') : '',
  extractFunction('renderChannelSnapshot'),
  extractFunction('renderSourceEditor'),
].join('\n');

vm.runInNewContext(code, sandbox);

// 1. renderChannelSnapshot: reject javascript: activationUrl, allow https:
sandbox.renderChannelSnapshot({
  available: true,
  channel: { title: 'Test', subscribers: 10, views: 100, videos: 2 },
  recent: { available: false, reason: 'API disabled', activationUrl: 'javascript:alert(1)' },
});
assert(
  !sandbox.container.innerHTML.includes('javascript:'),
  `Expected javascript: activationUrl to be stripped, got: ${sandbox.container.innerHTML}`
);

sandbox.renderChannelSnapshot({
  available: true,
  channel: { title: 'Test', subscribers: 10, views: 100, videos: 2 },
  recent: {
    available: false,
    reason: 'API disabled',
    activationUrl: 'https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com',
  },
});
assert(
  sandbox.container.innerHTML.includes('href="https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com"'),
  'Expected valid https activationUrl to be rendered'
);

// 2. renderSourceEditor: reject javascript: / data: url, allow https:
const badSourceHtml = sandbox.renderSourceEditor({ url: 'javascript:alert(2)', title: 'Bad' });
assert(
  !badSourceHtml.includes('href='),
  `Expected javascript: source.url to be stripped, got: ${badSourceHtml}`
);

const dataSourceHtml = sandbox.renderSourceEditor({ url: 'data:text/html,<script>alert(1)</script>', title: 'Data' });
assert(
  !dataSourceHtml.includes('href='),
  `Expected data: source.url to be stripped, got: ${dataSourceHtml}`
);

const goodSourceHtml = sandbox.renderSourceEditor({ url: 'https://example.com/report', title: 'Good' });
assert(
  goodSourceHtml.includes('href="https://example.com/report"'),
  'Expected valid https source.url to be rendered'
);
assert(
  goodSourceHtml.includes('rel="noopener noreferrer"'),
  'Expected rel="noopener noreferrer" on source link'
);

console.log('dashboard-safe-source-and-activation-urls: PASS');
