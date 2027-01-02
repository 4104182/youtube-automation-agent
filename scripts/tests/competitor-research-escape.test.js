'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('competitor-research.js escapes sourceUrl v query param in data-research-video attribute', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../dashboard/competitor-research.js'),
    'utf8'
  );

  assert.doesNotMatch(
    src,
    /data-research-video="\$\{escapeHTML\(lesson\.evidence\.referenceId\)\}\|\$\{new URL\(lesson\.evidence\.sourceUrl\)\.searchParams\.get\('v'\)\}"/,
    'video id query param must be escaped with escapeHTML'
  );
  assert.match(
    src,
    /data-research-video="\$\{escapeHTML\(lesson\.evidence\.referenceId\)\}\|\$\{escapeHTML\(new URL\(lesson\.evidence\.sourceUrl\)\.searchParams\.get\('v'\) \|\| ''\)\}"/
  );
});
