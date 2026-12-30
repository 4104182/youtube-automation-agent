const assert = require('node:assert/strict');
const importPlan = require('../import-storyboard');

module.exports = function testImport() {
  const first = { scene: 1, text: 'A signal broke the silence on the red planet.', durationSec: 4.5, frameKind: 'signal' };
  const second = { scene: 2, text: 'I followed it past the dunes to a gate.', durationSec: 4.5, frameKind: 'crossing' };
  const data = { format: 'youtube-automation-agent-storyboard-demo', schemaVersion: 2,
    totalShots: 2, shots: [first, second] };
  const { scenes, plan } = importPlan(data);
  assert.deepEqual(scenes.map(s => s.frameKind), ['signal', 'crossing']);
  assert.equal(scenes[0].estimatedSeconds, 4.5);
  assert.equal(plan.shots.map(s => s.spokenText).join(' '), first.text + ' ' + second.text);
  const split = importPlan({ ...data, shots: [{ ...first, text: 'One. Two!' }, { ...second, text: 'آج بارش ہوئی۔' }] });
  const before = JSON.stringify(split);
  const rows = importPlan.textPlan(split).split('\n');
  assert.match(rows[0], /estimated/);
  assert.deepEqual(rows.slice(1).map(row => row.split(' | ')[2]), ['signal', 'signal', 'crossing']);
  assert.ok(rows[3].endsWith('آج بارش ہوئی۔'));
  assert.equal(JSON.stringify(split), before);
  const separators = importPlan({ ...data, shots: [
    { ...first, text: 'Title\rrest\tand\u2028more\u2029end' },
    { ...second, text: 'Plain text.', frameKind: 'signal' }
  ] });
  const narrationBefore = JSON.stringify(separators.plan.shots.map(shot => shot.spokenText));
  const separatorRows = importPlan.textPlan(separators).split('\n');
  assert.equal(separatorRows.length, separators.plan.shots.length + 1);
  separatorRows.slice(1).forEach((row, index) => {
    assert.ok(row.startsWith((index + 1) + ' | '));
    assert.doesNotMatch(row, /[\t\r\u2028\u2029]/u);
  });
  assert.match(separatorRows[1], /Title rest and more end$/);
  assert.equal(JSON.stringify(separators.plan.shots.map(shot => shot.spokenText)), narrationBefore);
  assert.equal(JSON.stringify(separators), JSON.stringify(importPlan({ ...data, shots: [
    { ...first, text: 'Title\rrest\tand\u2028more\u2029end' },
    { ...second, text: 'Plain text.', frameKind: 'signal' }
  ] })));
  for (const field of ['text', 'frameKind']) {
    const bad = { ...second, [field]: 'private\0value' };
    assert.throws(() => importPlan({ ...data, shots: [first, bad] }), error =>
      error.message.includes('scene 2') && error.message.includes(field) && !error.message.includes('private'));
  }
  const lines = 'First line\n第二行';
  assert.equal(importPlan({ ...data, shots: [{ ...first, text: lines }, second] }).scenes[0].scriptText, lines);
  for (const change of [{ format: 'other' }, { schemaVersion: 3 }, { totalShots: 3 },
    { shots: [second, first] }, { shots: [], totalShots: 0 }]) {
    assert.throws(() => importPlan({ ...data, ...change }));
  }
  for (const [invalid, reason] of [[null, 'scene object'], [{ scene: 4 }, 'out of order'],
    [{ text: ' ' }, 'text'], [{ frameKind: null }, 'frameKind'], [{ durationSec: 0 }, 'durationSec']]) {
    const bad = invalid && { ...second, ...invalid };
    assert.throws(() => importPlan({ ...data, shots: [first, bad] }), error =>
      error.message.includes('scene 2') && error.message.includes(reason) && !error.message.includes(second.text));
  }
  for (const change of [{ text: ' ' }, { frameKind: {} }, { frameKind: '   ' }, { durationSec: -1 }]) {
    assert.throws(() => importPlan({ ...data, shots: [{ ...first, ...change }, second] }));
  }
};
