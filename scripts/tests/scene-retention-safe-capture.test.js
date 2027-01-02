const assert = require('node:assert/strict');
const Module = require('node:module');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return originalLoad.apply(this, arguments);
};

const { SceneRetentionEngine } = require('../../utils/scene-retention-engine');

(async () => {
  const saved = [];
  const db = {
    async saveRetentionSnapshot(snapshot) { saved.push(snapshot); return snapshot; },
    async saveLearningRecommendation() {},
  };
  const engine = new SceneRetentionEngine(db);

  assert.equal(await engine.capture(null, {}), null);
  assert.equal(await engine.capture({ videoId: 'v1', points: [] }, null), null);

  const points = Array.from({ length: 10 }, (_, i) => ({
    elapsedRatio: (i + 1) / 10,
    audienceWatchRatio: 1 - i * 0.05,
    relativeRetentionPerformance: 0.5,
    startedWatching: 10,
    stoppedWatching: 2,
    totalSegmentImpressions: 100,
  }));
  const snapshot = await engine.capture(
    { videoId: 'v1', points },
    { retentionScenes: [null, undefined, { id: 's1', duration: 30, label: 'Intro' }] }
  );
  assert.ok(snapshot);
  assert.equal(snapshot.durationSeconds, 30);
  assert.equal(saved.length, 1);

  console.log('scene-retention-safe-capture: PASS');
})();
