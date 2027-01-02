'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WORKFLOWS_DIR = path.join(__dirname, '..', '..', '.github', 'workflows');

test('all GitHub Actions workflows enforce least-privilege permissions, timeout-minutes, and persist-credentials: false', () => {
  const files = fs.readdirSync(WORKFLOWS_DIR).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'));
  assert.ok(files.length > 0, 'expected workflow files');

  for (const file of files) {
    const text = fs.readFileSync(path.join(WORKFLOWS_DIR, file), 'utf8');
    assert.match(text, /^permissions:\s*$/m, `${file}: missing explicit permissions block`);
    assert.match(text, /^\s+timeout-minutes:\s*\d+/m, `${file}: missing timeout-minutes`);

    const checkoutMatches = text.match(/uses:\s*actions\/checkout@[^\s]+/g) || [];
    for (const match of checkoutMatches) {
      const idx = text.indexOf(match);
      const window = text.slice(idx, idx + 180);
      assert.match(window, /persist-credentials:\s*false/, `${file}: ${match} missing persist-credentials: false`);
    }
  }
});
