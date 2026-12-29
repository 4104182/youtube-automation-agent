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

test('positive view deltas preserve measured zero and weight both averages', () => {
  const start = { views: 100, averageViewPercentage: 60, engagementRate: 6 };
  const zero = service.calculateArmResult(start, { views: 200, averageViewPercentage: 30, engagementRate: 3 });
  assert.equal(zero.averageViewPercentage, 0);
  assert.equal(zero.engagementRate, 0);
  const weighted = service.calculateArmResult(start, { views: 150, averageViewPercentage: 50, engagementRate: 5 });
  assert.equal(weighted.averageViewPercentage, 30);
  assert.equal(weighted.engagementRate, 3);
});
