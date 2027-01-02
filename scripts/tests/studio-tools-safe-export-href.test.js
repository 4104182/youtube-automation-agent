const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/studio-tools.js'),
  'utf8'
);

const start = source.indexOf('  function renderExportsPanel() {');
const end = source.indexOf('  function ', start + 10);
assert.ok(start >= 0 && end > start, 'renderExportsPanel not found');
const fnSource = source.slice(start, end);

const panel = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
const state = {
  exports: [
    { fileName: 'evil.mp4', exportKind: 'video', sizeBytes: 10, status: 'completed', downloadUrl: 'javascript:alert(1)' },
    { fileName: 'proto.mp4', exportKind: 'video', sizeBytes: 10, status: 'completed', downloadUrl: '//evil.example/x' },
    { fileName: 'ok.mp4', exportKind: 'video', sizeBytes: 10, status: 'completed', downloadUrl: '/api/studio/exports/exp-1/download' },
  ],
};

const context = vm.createContext({
  panel,
  state,
  $: () => panel,
  escapeHTML: (v) => String(v ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])),
  fmtBytes: (n) => `${n} B`,
  formats: [],
  String,
});

const renderLine = source.split('\n').find((line) => line.includes('href="${escapeHTML(e.downloadUrl)}"'));
assert.ok(renderLine, 'downloadUrl render line not found');
const expr = renderLine.trim().replace(/^<td>\$\{/, '').replace(/\}\<\/td>$/, '');
const out = state.exports.map((e) => vm.runInNewContext(expr, { e, escapeHTML: context.escapeHTML }));

assert.equal(out[0], 'Unavailable', 'javascript: downloadUrl must be rejected');
assert.equal(out[1], 'Unavailable', 'protocol-relative downloadUrl must be rejected');
assert.equal(out[2], '<a class="button ghost small" href="/api/studio/exports/exp-1/download" download>Download</a>');

console.log('studio-tools-safe-export-href: PASS');
