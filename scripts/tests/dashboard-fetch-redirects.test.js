'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('dashboard/app.js api() disables redirects on requests carrying x-api-key', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../dashboard/app.js'),
    'utf8'
  );
  const block = src.slice(src.indexOf('response = await fetch(url, {'), src.indexOf('});', src.indexOf('response = await fetch(url, {')) + 3);
  assert.match(block, /redirect:\s*'error'/);
});

test('dashboard/studio-tools.js apiRaw() disables redirects on requests carrying x-api-key', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../dashboard/studio-tools.js'),
    'utf8'
  );
  const start = src.indexOf('const res = await fetch(url, {');
  const block = src.slice(start, src.indexOf('});', start) + 3);
  assert.match(block, /redirect:\s*'error'/);
});
