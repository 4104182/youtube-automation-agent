'use strict';

// This entry point must also work in a fresh checkout without node_modules.
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

test('Storyboard validation and shot lists', require('./storyboard-import'));
test('Subtitle timing and multilingual text', require('./subtitle-drafts'));

function run(script, ...args) {
  return execFileSync(process.execPath, ['scripts/' + script, ...args], {
    cwd: path.resolve(__dirname, '../..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

test('Sample storyboard produces readable JSON and a numbered list', () => {
  const input = 'examples/storyboard.json';
  const { scenes, plan } = JSON.parse(run('import-storyboard.js', input));
  assert.equal(scenes.length, require('../../examples/storyboard.json').totalShots);
  const rows = run('import-storyboard.js', input, '--text').trimEnd().split(/\r?\n/).slice(1);
  assert.equal(rows.length, plan.shots.length);
  plan.shots.forEach((shot, index) => {
    assert.ok(rows[index].startsWith((index + 1) + ' | '));
    assert.ok(rows[index].endsWith(' | ' + shot.spokenText));
  });
});

test('Subtitle CLI keeps warnings out of both caption formats', () => {
  const input = 'examples/train.txt';
  const srt = run('subtitle-drafts.js', input);
  const vtt = run('subtitle-drafts.js', input, '--vtt');
  assert.match(srt, /^1\n00:00:00,000 --> /);
  assert.match(vtt, /^WEBVTT\n\n1\n00:00:00\.000 --> /);
  assert.doesNotMatch(srt + vtt, /Draft only/);
});
