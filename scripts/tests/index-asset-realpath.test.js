'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('index.js resolves symlinks via fs.realpath and sets dotfiles: deny on all asset sendFile routes', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../index.js'), 'utf8');

  assert.doesNotMatch(
    src,
    /return res\.sendFile\(resolved\);/,
    'index.js asset routes must not call res.sendFile(resolved) without realpath check and dotfiles: deny'
  );
  assert.match(src, /await fs\.realpath\(/);
  assert.equal((src.match(/res\.sendFile\(realTarget,\s*\{\s*dotfiles:\s*'deny'\s*\}\);/g) || []).length, 3);
});
