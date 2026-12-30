const assert = require('node:assert/strict');
const test = require('node:test');
const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

const engine = new ChannelLearningEngine({});

const outcomes = { subscribersAvailable: true, netSubscribers: 1 };

test('a measured zero primary impression count is preserved over a thumbnail fallback', () => {
  const metrics = engine.normalizeMetrics({
    analytics: { views: { totalImpressions: 0 }, outcomes },
    thumbnailMetrics: { impressions: 500, available: true }
  });
  assert.equal(metrics.impressions, 0);
  assert.equal(metrics.subscribersPerThousandImpressions, null);
});

test('a missing primary impression count uses available thumbnail data', () => {
  const metrics = engine.normalizeMetrics({
    analytics: { views: {}, outcomes },
    thumbnailMetrics: { impressions: 500, available: true }
  });
  assert.equal(metrics.impressions, 500);
  assert.equal(metrics.subscribersPerThousandImpressions, 2);
});

test('a missing primary impression count ignores unavailable thumbnail data', () => {
  const metrics = engine.normalizeMetrics({
    analytics: { views: {}, outcomes },
    thumbnailMetrics: { impressions: 500, available: false }
  });
  assert.equal(metrics.impressions, null);
  assert.equal(metrics.subscribersPerThousandImpressions, null);
});

test('a zero thumbnail impression count is a measured zero fallback', () => {
  const metrics = engine.normalizeMetrics({
    analytics: { views: {} },
    thumbnailMetrics: { impressions: 0, available: true }
  });
  assert.equal(metrics.impressions, 0);
  assert.equal(metrics.subscribersPerThousandImpressions, null);
});
