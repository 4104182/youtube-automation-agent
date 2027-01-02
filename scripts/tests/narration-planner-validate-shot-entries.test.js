const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reconcileShotTiming } = require('../../utils/narration-shot-planner');

test('reconcileShotTiming rejects null or non-object shot entries with INVALID_NARRATION_TIMING', () => {
  for (const invalid of [[null], ['bad'], [[]]]) {
    assert.throws(
      () => reconcileShotTiming(invalid, { duration: 10 }),
      err => err.code === 'INVALID_NARRATION_TIMING' && err.status === 400
    );
  }
});

test('reconcileShotTiming still reconciles valid shot objects', () => {
  const result = reconcileShotTiming(
    [{ id: 's1', spokenText: 'Hello world.', duration: 5 }],
    { duration: 10 }
  );
  assert.equal(result.shots.length, 1);
  assert.equal(result.shots[0].duration, 10);
});
