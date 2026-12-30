'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('compare local baselines without printing private input', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'baseline-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = ['first', 'second'].map(name => path.join(dir, name + '.json'));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../growth/compare-baselines.js'), ...args, ...files], { encoding: 'utf8' });
  const a = { schemaVersion: 1, capturedAt: '2026-01-01T00:00:00Z', repository: { fullName: 'demo/sample', stars: 4, forks: 3, subscribers: 2 } };
  const b = { ...a, capturedAt: '2026-01-02T00:00:00Z', repository: { ...a.repository, stars: 6, forks: 2 }, referrers: ['private'] };
  fs.writeFileSync(files[0], JSON.stringify(a));
  fs.writeFileSync(files[1], JSON.stringify(b));
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), a.capturedAt + ' → ' + b.capturedAt + '\nstars: +2\nforks: -1\nsubscribers: 0');
  for (const capturedAt of ['2026-02-30T00:00:00Z', '2026-02-29T00:00:00Z', '2026-04-31T12:00:00+02:00']) {
    fs.writeFileSync(files[1], JSON.stringify({ ...b, capturedAt }));
    const invalid = run();
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.doesNotMatch(invalid.stderr, /private|2026-/);
  }
  for (const capturedAt of ['2028-02-29T00:00:00Z', '2026-02-01T00:00:00+02:00']) {
    fs.writeFileSync(files[1], JSON.stringify({ ...b, capturedAt }));
    assert.equal(run().status, 0);
  }
  fs.writeFileSync(files[1], JSON.stringify(b));
  const json = run('--json');
  assert.equal(json.status, 0);
  assert.deepEqual(JSON.parse(json.stdout), {
    repository: 'demo/sample', from: a.capturedAt, to: b.capturedAt,
    deltas: { stars: 2, forks: -1, subscribers: 0 }
  });
  for (const other of [{ ...b, schemaVersion: 2 }, { ...b, capturedAt: '2025-01-01' },
    { ...b, repository: { ...b.repository, fullName: 'demo/other' } },
    ...[-1, 0.5, '2', null].map(stars => ({ ...b, repository: { ...b.repository, stars } }))]) {
    fs.writeFileSync(files[1], JSON.stringify(other));
    for (const flags of [[], ['--json']]) {
      const invalid = run(...flags);
      assert.equal(invalid.status, 1);
      assert.equal(invalid.stdout, '');
      assert.doesNotMatch(invalid.stderr, /private/);
    }
  }
});
