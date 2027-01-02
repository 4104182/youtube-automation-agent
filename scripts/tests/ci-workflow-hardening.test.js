'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const CI_WORKFLOW = path.join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml');

test('ci.yml sets least-privilege permissions, job timeout-minutes, and persist-credentials: false', () => {
  const yml = fs.readFileSync(CI_WORKFLOW, 'utf8');
  assert.match(yml, /^permissions:\s*\n\s+contents:\s*read\b/m);
  assert.match(yml, /^\s+timeout-minutes:\s*\d+\b/m);
  assert.match(yml, /uses:\s*actions\/checkout@v4\s*\n\s+with:\s*\n\s+persist-credentials:\s*false\b/);
});
