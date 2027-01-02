'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('setup.js writes .env atomically with private 0o600 permissions instead of raw fs.writeFile', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../setup.js'), 'utf8');

  assert.doesNotMatch(
    src,
    /await fs\.writeFile\(path\.join\(__dirname,\s*'\.env'\),\s*envContent\)/,
    'setup.js must not write .env with default-permission fs.writeFile'
  );
  assert.match(src, /async function writePrivateFile\(/);
  assert.match(src, /0o600/);
  assert.match(src, /await writePrivateFile\(path\.join\(__dirname,\s*'\.env'\),\s*envContent\)/);
});
