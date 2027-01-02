'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

test('flowpilot panel.js escapes tab id when rendering tabSelect options', () => {
  const source = fs.readFileSync(path.join(ROOT, 'integrations/flowpilot-local/extension/panel.js'), 'utf8');
  const fnMatch = source.match(/async function tabs\(\)\{[^\n]*\}/);
  assert.ok(fnMatch, 'Expected tabs() function in panel.js');
  assert.doesNotMatch(fnMatch[0], /value="\$\{t\.id\}"/, 't.id must be escaped with esc()');
  assert.match(fnMatch[0], /value="\$\{esc\(t\.id\)\}"/, 'Expected value="${esc(t.id)}"');
});
