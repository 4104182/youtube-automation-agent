'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('compare-baselines rejects symlinks and oversized files', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'baseline-safe-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const script = path.join(__dirname, '../growth/compare-baselines.js');
  const first = path.join(dir, 'first.json');
  const second = path.join(dir, 'second.json');
  const link = path.join(dir, 'link.json');
  const big = path.join(dir, 'big.json');

  const a = { schemaVersion: 1, capturedAt: '2026-01-01T00:00:00Z', repository: { fullName: 'demo/sample', stars: 4, forks: 3, subscribers: 2 } };
  const b = { ...a, capturedAt: '2026-01-02T00:00:00Z', repository: { ...a.repository, stars: 6, forks: 2 } };
  fs.writeFileSync(first, JSON.stringify(a));
  fs.writeFileSync(second, JSON.stringify(b));
  fs.symlinkSync(second, link);
  fs.writeFileSync(big, JSON.stringify({ ...b, pad: 'x'.repeat(1024 * 1024 + 16) }));

  const symRun = spawnSync(process.execPath, [script, first, link], { encoding: 'utf8', timeout: 5000 });
  assert.equal(symRun.status, 1, 'symlink baseline must be rejected');
  assert.equal(symRun.stdout, '');

  const bigRun = spawnSync(process.execPath, [script, first, big], { encoding: 'utf8', timeout: 5000 });
  assert.equal(bigRun.status, 1, 'oversized baseline (>1 MiB) must be rejected');
  assert.equal(bigRun.stdout, '');
});
