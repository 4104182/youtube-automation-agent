const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { SceneRetentionEngine } = require('../../utils/scene-retention-engine');

test('capture ignores negative durationSeconds and falls back to positive duration sources', async () => {
  let saved = null;
  const db = {
    async saveRetentionSnapshot(snapshot) { saved = snapshot; return snapshot; },
    async saveLearningRecommendation() {}
  };
  const engine = new SceneRetentionEngine(db);
  const points = Array.from({ length: 10 }, (_, idx) => ({
    elapsedRatio: (idx + 1) / 10,
    audienceWatchRatio: 0.8,
    relativeRetentionPerformance: 0.5,
    startedWatching: 100,
    stoppedWatching: 5,
    totalSegmentImpressions: 100
  }));

  await engine.capture(
    { videoId: 'vid-1', durationSeconds: -10, points },
    { retentionDuration: 120, retentionScenes: [{ id: 's1', duration: 60 }, { id: 's2', duration: 60 }] }
  );

  assert.ok(saved, 'snapshot should be saved');
  assert.equal(saved.durationSeconds, 120);
});
