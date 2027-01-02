'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const BACKUP_FILE = path.join(__dirname, '..', 'backup', 'studio-backup.js');
const SNAPSHOT_FILE = path.join(__dirname, '..', 'growth', 'snapshot-github.js');

test('studio-backup.js streams sha256File instead of buffering whole file with readFile', () => {
  const src = fs.readFileSync(BACKUP_FILE, 'utf8');
  const match = src.match(/async function sha256File\(filePath\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'sha256File not found');
  assert.doesNotMatch(match[0], /fsp\.readFile/);
  assert.match(match[0], /fs\.createReadStream/);
});

test('studio-backup.js sets timeout on all git execFileSync calls', () => {
  const src = fs.readFileSync(BACKUP_FILE, 'utf8');
  const calls = [...src.matchAll(/execFileSync\('git',[\s\S]*?\}\)/g)];
  assert.ok(calls.length >= 6, `expected git execFileSync calls, found ${calls.length}`);
  for (const [snippet] of calls) {
    assert.match(snippet, /\btimeout:\s*(?:GIT_TIMEOUT_MS|[1-9]\d*)\b/, `missing timeout in:\n${snippet}`);
  }
});

test('snapshot-github.js sets timeout on gh execFileSync call', () => {
  const src = fs.readFileSync(SNAPSHOT_FILE, 'utf8');
  const calls = [...src.matchAll(/execFileSync\('gh',[\s\S]*?\}\)/g)];
  assert.equal(calls.length, 1, `expected 1 gh execFileSync call, found ${calls.length}`);
  assert.match(calls[0][0], /\btimeout:\s*(?:GH_TIMEOUT_MS|[1-9]\d*)\b/);
});
