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

function ranges(durations, videoSeconds) {
  const scenes = engine.scaleTimeline(durations.map((duration, index) => ({ id: `s${index}`, duration })), videoSeconds);
  scenes.forEach((scene, index) => {
    assert.equal(scene.id, `s${index}`);
    assert.ok(scene.endSeconds >= scene.startSeconds, `scene ${index} is reversed`);
    if (index) assert.equal(scene.startSeconds, scenes[index - 1].endSeconds);
    assert.ok(Math.abs(scene.endSeconds - scene.startSeconds - scene.duration) < 0.011, `scene ${index} length`);
  });
  if (scenes.length) {
    assert.equal(scenes[0].startSeconds, 0);
    assert.equal(scenes.at(-1).endSeconds, videoSeconds);
  }
  return scenes.map(scene => [scene.startSeconds, scene.endSeconds]);
}

test('scenes without a length stay inside the video', () => {
  assert.deepEqual(ranges([10, 0, 0], 10), [[0, 10], [10, 10], [10, 10]]);
  assert.deepEqual(ranges([0, 0, 10], 10), [[0, 0], [0, 0], [0, 10]]);
  assert.deepEqual(ranges([5, 0, 5], 20), [[0, 10], [10, 10], [10, 20]]);
  assert.deepEqual(ranges([5, -3, 5], 10), [[0, 5], [5, 5], [5, 10]]);
  assert.deepEqual(ranges([0, 0, 0], 10), []);
});

test('ordinary scenes still fill the measured length', () => {
  assert.deepEqual(ranges([15, 30, 45], 90), [[0, 15], [15, 45], [45, 90]]);
  assert.deepEqual(ranges([1, 1, 1], 10), [[0, 3.33], [3.33, 6.67], [6.67, 10]]);
  ranges([1, 2, 3, 0.004, 0], 10.006);
});

test('the last sample belongs to the last scene that has a length', () => {
  const scenes = engine.scaleTimeline([{ id: 'only', duration: 10 }, { id: 'empty', duration: 0 }], 10.004);
  const metrics = engine.mapPointsToScenes([0.5, 1].map(elapsedRatio => ({
    elapsedRatio, audienceWatchRatio: 0.9, relativeRetentionPerformance: 0.5, stoppedWatching: 0, totalSegmentImpressions: 0
  })), scenes, 10.004);
  assert.deepEqual(metrics.map(metric => [metric.id, metric.pointCount]), [['only', 2]]);
});
