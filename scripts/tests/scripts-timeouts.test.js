'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

test('pack-offline.js sets explicit timeouts on all execFileSync and spawnSync calls', () => {
  const source = fs.readFileSync(path.join(ROOT, 'scripts/packaging/pack-offline.js'), 'utf8');
  assert.match(source, /const\s+EXEC_TIMEOUT_MS\s*=\s*\d[\d_]*\s*;/);
  const execCount = (source.match(/execFileSync\(/g) || []).length;
  assert.equal(execCount, 3, 'Expected 3 execFileSync calls in pack-offline.js');
  const timeoutCount = (source.match(/\{\s*cwd:[^}]*timeout:\s*EXEC_TIMEOUT_MS\s*\}/g) || []).length;
  assert.equal(timeoutCount, 3, 'Expected all 3 execFileSync calls to pass timeout: EXEC_TIMEOUT_MS');
  const spawnMatch = source.match(/spawnSync\([\s\S]*?\}\);/);
  assert.ok(spawnMatch, 'Expected spawnSync call in pack-offline.js inline check');
  assert.match(spawnMatch[0], /timeout:\s*\d[\d_]*/, 'Missing explicit timeout in inline spawnSync call');
});

test('capture-screenshots.js waitForHealth bounds /health fetch with timeout and redirect: error', () => {
  const source = fs.readFileSync(path.join(ROOT, 'scripts/docs/capture-screenshots.js'), 'utf8');
  const fnMatch = source.match(/async function waitForHealth\([\s\S]*?\n\}/);
  assert.ok(fnMatch, 'Expected waitForHealth function in capture-screenshots.js');
  const body = fnMatch[0];
  assert.match(body, /fetch\(\s*`\$\{baseUrl\}\/health`\s*,\s*\{[\s\S]*?signal:\s*AbortSignal\.timeout\(/,
    'waitForHealth fetch must pass AbortSignal.timeout(...)');
  assert.match(body, /redirect:\s*'error'/,
    'waitForHealth fetch must disable redirects');
});
