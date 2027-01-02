const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..', '..');
const CI_PATH = path.join(ROOT, '.github', 'workflows', 'ci.yml');

test('ci.yml sets least-privilege permissions, job timeout, and persist-credentials: false', () => {
  const text = fs.readFileSync(CI_PATH, 'utf8');
  assert.match(text, /^permissions:\s*\n\s+contents:\s*read\s*$/m, 'ci.yml must declare permissions: contents: read');
  assert.match(text, /^\s+timeout-minutes:\s*\d+\s*$/m, 'ci.yml job must declare timeout-minutes');
  assert.match(
    text,
    /uses:\s*actions\/checkout@v4\s*\n\s+with:\s*\n\s+persist-credentials:\s*false/m,
    'ci.yml checkout must set persist-credentials: false',
  );
});
