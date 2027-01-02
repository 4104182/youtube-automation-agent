'use strict';
const assert = require('node:assert/strict');
const { buildShotPlan, reconcileShotTiming } = require('../../utils/narration-shot-planner');

let failed = false;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed = true;
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

check('buildShotPlan handles null options without TypeError', () => {
  const plan = buildShotPlan([{ id: 's1', scriptText: 'Hello world.' }], null);
  assert.equal(plan.shots.length, 1);
  assert.equal(plan.timingBasis, 'estimated_text');
});

check('reconcileShotTiming rejects null options with INVALID_NARRATION_TIMING', () => {
  assert.throws(
    () => reconcileShotTiming([{ id: 's1', spokenText: 'Hello world.', duration: 2 }], null),
    err => err && err.code === 'INVALID_NARRATION_TIMING' && err.status === 400
  );
});

check('reconcileShotTiming rejects null shot entries with INVALID_NARRATION_TIMING', () => {
  assert.throws(
    () => reconcileShotTiming([null], { duration: 2 }),
    err => err && err.code === 'INVALID_NARRATION_TIMING' && err.status === 400
  );
});

if (failed) process.exit(1);
