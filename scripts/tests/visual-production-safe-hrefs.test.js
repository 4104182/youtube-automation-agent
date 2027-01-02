'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('dashboard/visual-production.js sanitizes external hrefs, adds noopener noreferrer, and escapes proof/brief IDs', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../dashboard/visual-production.js'), 'utf8');

  assert.doesNotMatch(src, /target="_blank">Inspected source/, 'target=_blank link must include rel=noopener noreferrer');
  assert.doesNotMatch(src, /data-proof-id="\$\{item\.id\}"/, 'data-proof-id must be escaped');
  assert.doesNotMatch(src, /data-thumbnail-brief="\$\{brief\.id\}"/, 'data-thumbnail-brief must be escaped');
  assert.equal((src.match(/href="\$\{visualSafeUrl\(/g) || []).length, 4);

  const helperMatch = src.match(/const visualSafeUrl =[\s\S]*?\n\};/);
  assert.ok(helperMatch, 'visualSafeUrl helper must be defined');
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const visualSafeUrl = vm.runInNewContext(`${helperMatch[0]}\nvisualSafeUrl;`, { escapeHTML, URL });
  assert.equal(visualSafeUrl('javascript:alert(1)'), '#');
  assert.equal(visualSafeUrl('data:text/html,hi'), '#');
  assert.equal(visualSafeUrl('https://www.youtube.com/watch?v=abc'), 'https://www.youtube.com/watch?v=abc');
  assert.equal(visualSafeUrl('https://www.youtube.com/watch?v=abc', 12), 'https://www.youtube.com/watch?v=abc&amp;t=12s');
  assert.equal(visualSafeUrl('https://example.org/paper', 5), 'https://example.org/paper?t=5s');
});
