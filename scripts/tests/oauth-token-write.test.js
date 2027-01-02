'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

for (const rel of ['modern-auth.js', 'oauth-server.js']) {
  test(`${rel} writes OAuth tokens atomically with 0o600 exclusive temp file`, () => {
    const source = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(
      source,
      /fs\.writeFileSync\([^\n]*tokenData/,
      `${rel} must not write tokenData directly with fs.writeFileSync`
    );
    assert.match(source, /function writePrivateFileSync\(/);
    assert.match(source, /O_WRONLY\s*\|\s*fs\.constants\.O_CREAT\s*\|\s*fs\.constants\.O_EXCL/);
    assert.match(source, /0o600/);
    assert.match(source, /fs\.fsyncSync\(/);
    assert.match(source, /fs\.renameSync\(/);
  });
}
