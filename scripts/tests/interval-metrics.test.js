const assert = require('node:assert/strict');
const test = require('node:test');
const { GrowthExperimentService } = require('../../utils/growth-experiment-service');

const service = new GrowthExperimentService({
  listExperimentSamples: async () => [],
  updateExperimentArm: async () => {}
}, null, null, { logger: {} });

test('flat and declining counts cannot qualify an arm using lifetime retention', async () => {
  for (const views of [100, 99]) {
    const result = service.calculateArmResult({ views: 100 }, {
      views, impressions: 1000, clicks: 100, averageViewPercentage: 60, engagementRate: 5
    });
    assert.equal(result.averageViewPercentage, null);
    assert.equal(result.engagementRate, null);
    const evaluation = await service.evaluate({
      id: 'sample', minImpressions: 100, guardrails: {},
      arms: [
        { id: 'control', isControl: true, result: { ...result, views: 20, clicks: 30, ctr: 3, averageViewPercentage: 55, engagementRate: 4 } },
        { id: 'other', result }
      ]
    });
    assert.equal(evaluation.eligibleArms, 1);
    assert.equal(evaluation.winnerArmId, null);
  }
});

const captureService = dailyData => new GrowthExperimentService({
  listExperimentSamples: async () => [],
  updateExperimentArm: async () => {}
}, {
  analyzeVideoPerformance: async () => ({
    analytics: {
      views: { totalViews: 10, totalImpressions: 100, averageCTR: 5, dailyData },
      watchTime: { totalWatchTime: 20, averageViewPercentage: 50 },
      engagement: { engagementRate: 4 },
      outcomes: { netSubscribers: 1 }
    },
    thumbnailMetrics: { impressions: 100, clickThroughRate: 5 }
  })
}, null, { logger: {} });
const evidenceError = { code: 'EXPERIMENT_EVIDENCE_UNAVAILABLE' };

test('captureMetrics rejects a malformed CTR in a daily row', async () => {
  await assert.rejects(captureService([['day', 10, 100, 'bad']]).captureMetrics('fixture'), evidenceError);
});

test('captureMetrics rejects a null daily row without a raw TypeError', async () => {
  await assert.rejects(captureService([null]).captureMetrics('fixture'), evidenceError);
  await assert.rejects(captureService([['day', 10]]).captureMetrics('fixture'), evidenceError);
});

test('captureMetrics rejects a missing CTR instead of counting it as zero', async () => {
  await assert.rejects(captureService([['day', 10, 100]]).captureMetrics('fixture'), evidenceError);
  await assert.rejects(captureService([['day', 10, ' ', 5]]).captureMetrics('fixture'), evidenceError);
});

test('captureMetrics rejects invalid impressions and out-of-range CTR', async () => {
  for (const row of [
    ['day', 10, -1, 5], ['day', 10, 'bad', 5], ['day', 10, null, 5],
    ['day', 10, 100, 101], ['day', 10, 100, -1], ['day', 10, 100, null]
  ]) {
    await assert.rejects(captureService([row]).captureMetrics('fixture'), evidenceError);
  }
});

test('captureMetrics accepts genuine zero CTR and impressions in daily rows', async () => {
  const zeroCtr = await captureService([['day', 10, 100, 0]]).captureMetrics('fixture');
  assert.equal(zeroCtr.metrics.clicks, 0);
  const zeroRow = await captureService([['day', 0, 0, 0]]).captureMetrics('fixture');
  assert.equal(zeroRow.metrics.clicks, 0);
});

test('captureMetrics sums valid daily rows and keeps the aggregate fallback', async () => {
  const fromRows = await captureService([['day', 10, 100, 5], ['day', 2, 20, 10]]).captureMetrics('fixture');
  assert.equal(fromRows.metrics.clicks, 7);
  const fromAggregate = await captureService([]).captureMetrics('fixture');
  assert.equal(fromAggregate.metrics.clicks, 5);
});

test('positive view deltas preserve measured zero and weight both averages', () => {
  const start = { views: 100, averageViewPercentage: 60, engagementRate: 6 };
  const zero = service.calculateArmResult(start, { views: 200, averageViewPercentage: 30, engagementRate: 3 });
  assert.equal(zero.averageViewPercentage, 0);
  assert.equal(zero.engagementRate, 0);
  const weighted = service.calculateArmResult(start, { views: 150, averageViewPercentage: 50, engagementRate: 5 });
  assert.equal(weighted.averageViewPercentage, 30);
  assert.equal(weighted.engagementRate, 3);
});
