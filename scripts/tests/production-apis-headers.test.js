'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('manual-production-api.js sets nosniff and dotfiles: deny on sendFile', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../utils/manual-production-api.js'),
    'utf8'
  );
  assert.match(
    src,
    /res\.set\('X-Content-Type-Options',\s*'nosniff'\);return res\.sendFile\(await service\.safePath\(filename\),\s*\{dotfiles:'deny'\}\);/
  );
});

test('visual-production-api.js sets nosniff and dotfiles: deny on sendFile', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../utils/visual-production-api.js'),
    'utf8'
  );
  assert.match(
    src,
    /res\.set\('X-Content-Type-Options',\s*'nosniff'\);\s*return res\.sendFile\(path\.resolve\(filename\),\s*\{\s*dotfiles:\s*'deny'\s*\}\);/
  );
});
