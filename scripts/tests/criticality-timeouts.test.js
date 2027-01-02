'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const TARGET = path.join(__dirname, '..', 'growth', 'criticality.js');

test('all execFileSync calls in criticality.js specify a timeout', () => {
  const src = fs.readFileSync(TARGET, 'utf8');
  const calls = [...src.matchAll(/execFileSync\([\s\S]*?\n\s*\}\);/g)];
  assert.equal(calls.length, 3, `expected 3 execFileSync calls, found ${calls.length}`);
  for (const [snippet] of calls) {
    assert.match(snippet, /\btimeout:\s*(?:EXEC_TIMEOUT_MS|[1-9]\d*)\b/, `missing timeout in:\n${snippet}`);
  }
});
