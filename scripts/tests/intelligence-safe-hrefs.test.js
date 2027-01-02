'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('dashboard/intelligence.js sanitizes dynamic href URLs, encodes IDs, and escapes item.kind', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../dashboard/intelligence.js'), 'utf8');

  assert.doesNotMatch(src, /href="\$\{escapeHTML\(/, 'dynamic href must not rely on escapeHTML alone');
  assert.doesNotMatch(src, /Open original YouTube \$\{item\.kind\}/, 'item.kind must be escaped');
  assert.match(src, /const intelSafeUrl =/);
  assert.equal((src.match(/href="\$\{intelSafeUrl\(/g) || []).length, 5);
  assert.match(src, /channel\/\$\{encodeURIComponent\(channel\.channelId \|\| ''\)\}/);
  assert.match(src, /watch\?v=\$\{encodeURIComponent\(video\.videoId \|\| ''\)\}/);

  // Behavioral check of intelSafeUrl extracted directly from source
  const helperMatch = src.match(/const intelSafeUrl =[\s\S]*?\n\};/);
  assert.ok(helperMatch, 'intelSafeUrl helper must be defined');
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const sandbox = { escapeHTML, URL };
  const intelSafeUrl = vm.runInNewContext(`${helperMatch[0]}\nintelSafeUrl;`, sandbox);
  assert.equal(intelSafeUrl('javascript:alert(1)'), '#');
  assert.equal(intelSafeUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(intelSafeUrl('not-a-url'), '#');
  assert.equal(intelSafeUrl('https://www.youtube.com/watch?v=abc&t=1'), 'https://www.youtube.com/watch?v=abc&amp;t=1');
  assert.equal(intelSafeUrl('http://example.com/a'), 'http://example.com/a');
});
