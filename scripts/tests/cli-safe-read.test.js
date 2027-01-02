'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('subtitle-drafts.js and import-storyboard.js reject symlinks', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-safe-read-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const textFile = path.join(dir, 'script.txt');
  const textLink = path.join(dir, 'script-link.txt');
  fs.writeFileSync(textFile, 'Hello world.');
  fs.symlinkSync(textFile, textLink);

  const subScript = path.join(__dirname, '../subtitle-drafts.js');
  const subRun = spawnSync(process.execPath, [subScript, textLink], { encoding: 'utf8', timeout: 5000 });
  assert.equal(subRun.status, 1, 'subtitle-drafts.js must reject symlink input');
  assert.equal(subRun.stdout, '');

  const storyFile = path.join(dir, 'storyboard.json');
  const storyLink = path.join(dir, 'storyboard-link.json');
  fs.copyFileSync(path.join(__dirname, '../../examples/storyboard.json'), storyFile);
  fs.symlinkSync(storyFile, storyLink);

  const storyScript = path.join(__dirname, '../import-storyboard.js');
  const storyRun = spawnSync(process.execPath, [storyScript, storyLink], { encoding: 'utf8', timeout: 5000 });
  assert.equal(storyRun.status, 1, 'import-storyboard.js must reject symlink input');
  assert.equal(storyRun.stdout, '');
});
