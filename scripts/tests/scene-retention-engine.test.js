const assert = require('node:assert/strict');
const test = require('node:test');
const { SceneRetentionEngine } = require('../../utils/scene-retention-engine');

const engine = new SceneRetentionEngine({});
const timeline = engine.scaleTimeline([{ id: 'a', duration: 5 }, { id: 'b', duration: 5 }], 10);

function measure(...samples) {
  return engine.mapPointsToScenes(samples.map(([elapsedRatio, audienceWatchRatio]) => ({
    elapsedRatio, audienceWatchRatio, relativeRetentionPerformance: 0.5,
    startedWatching: 0, stoppedWatching: 0, totalSegmentImpressions: 0
  })), timeline, 10);
}

test('a rise into a new scene counts as that scene\'s lift', () => {
  const [first, second] = measure([0.3, 0.5], [0.7, 0.9], [0.9, 0.9]);
  assert.equal(first.largestLiftPoints, 0);
  assert.equal(second.largestLiftPoints, 40);
  assert.equal(second.largestDropPoints, 0);
  assert.equal(second.changePoints, 0);
  assert.equal(second.signal, 'rewatch');
});

test('the first sample of the video has nothing to rise from', () => {
  const [first] = measure([0.1, 0.9], [0.3, 0.9], [0.7, 0.9], [0.9, 0.9]);
  assert.equal(first.largestLiftPoints, 0);
  assert.equal(first.largestDropPoints, 0);
});

test('a fall into a new scene still counts as its drop, with no lift', () => {
  const [, second] = measure([0.3, 0.9], [0.7, 0.5], [0.9, 0.5]);
  assert.equal(second.largestDropPoints, 40);
  assert.equal(second.largestLiftPoints, 0);
  assert.equal(second.signal, 'drop_off');
});

test('a larger rise inside the scene still wins, and one sample is still too few', () => {
  const [, second] = measure([0.3, 0.5], [0.7, 0.6], [0.9, 0.8]);
  assert.equal(second.largestLiftPoints, 20);
  assert.equal(second.changePoints, 20);
  const [, single] = measure([0.3, 0.5], [0.7, 0.9]);
  assert.equal(single.largestLiftPoints, 40);
  assert.equal(single.signal, 'insufficient');
});
