'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('creator-studio-api.js sets nosniff and dotfiles: deny for asset and export file responses', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../utils/creator-studio-api.js'),
    'utf8'
  );

  assert.match(
    src,
    /res\.set\('X-Content-Type-Options',\s*'nosniff'\);\s*return res\.sendFile\(fullPath,\s*\{\s*acceptRanges:\s*true,\s*dotfiles:\s*'deny'\s*\}\);/
  );
  assert.match(
    src,
    /res\.set\('X-Content-Type-Options',\s*'nosniff'\);\s*return res\.download\(fullPath,\s*row\.file_name,\s*\{\s*dotfiles:\s*'deny'\s*\}\);/
  );
});
