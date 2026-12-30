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
