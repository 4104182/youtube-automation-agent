'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('dashboard/flowpilot.js validates previewUrl/url against javascript:/data: schemes', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../dashboard/flowpilot.js'), 'utf8');

  assert.doesNotMatch(src, /href="\$\{escapeHTML\(source\.previewUrl\|\|source\.url\)\}"/, 'href must use flowpilotSafeUrl');
  assert.doesNotMatch(src, /src="\$\{escapeHTML\(source\.previewUrl\|\|source\.url\)\}"/, 'src must use flowpilotSafeUrl');
  assert.equal((src.match(/flowpilotSafeUrl\(source\.previewUrl\|\|source\.url\)/g) || []).length, 3);

  const helperMatch = src.match(/function flowpilotSafeUrl\(value\)\s*\{[\s\S]*?\n\}/);
  assert.ok(helperMatch, 'flowpilotSafeUrl helper must be defined');
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const flowpilotSafeUrl = vm.runInNewContext(`${helperMatch[0]}\nflowpilotSafeUrl;`, { escapeHTML, URL });
  assert.equal(flowpilotSafeUrl('javascript:alert(1)'), '#');
  assert.equal(flowpilotSafeUrl('data:image/svg+xml,<svg/>'), '#');
  assert.equal(flowpilotSafeUrl('//evil.example/x.png'), '#');
  assert.equal(flowpilotSafeUrl('/api/visual-production/masters/m1/assets/front'), '/api/visual-production/masters/m1/assets/front');
  assert.equal(flowpilotSafeUrl('https://example.com/a.png?v=1&x=2'), 'https://example.com/a.png?v=1&amp;x=2');
});
