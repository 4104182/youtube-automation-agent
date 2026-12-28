const assert = require('node:assert/strict');
const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');
const { AnalyticsOptimizationAgent } = require('../../agents/analytics-optimization-agent');

module.exports = async function learningEvidence() {
  const learning = new ChannelLearningEngine({
    saveLearningRecommendation: async () => ({ id: 'draft', status: 'pending' }),
    reviewLearningRecommendation: async (id, status) => ({ id, status })
  });
  for (const evidence of [{}, { observer: 'assistant' }, { observer: 'assistant', creatorApproved: true },
    { observer: 'creator', creatorApproved: false }]) {
    assert.equal((await learning.saveCreativeObservation({ evidence })).status, 'pending');
  }
  assert.equal((await learning.saveCreativeObservation({
    evidence: { observer: 'creator', creatorApproved: true }
  })).status, 'approved');

  const analytics = new AnalyticsOptimizationAgent({}, { getYouTubeAuth: () => ({}) });
  const header = ['elapsedVideoTimeRatio', 'audienceWatchRatio', 'relativeRetentionPerformance',
    'startedWatching', 'stoppedWatching', 'totalSegmentImpressions'];
  const rows = [[0.1, 0, 0, 0, 0, 0], [0.2, 1.4, 0.8, 2, 3, 14]];
  const data = { columnHeaders: header.map(name => ({ name })), rows };
  analytics.youtubeAnalytics = { reports: { query: async () => ({ data }) } };
  for (const value of [null, undefined, ' ', false, -1, 'NaN', Infinity]) {
    rows.push([0.3, value, 0.6, 0, 1, 8]);
  }
  rows.push([1.5, 1, 0.3, 1, 2, 3], [0.8, 1, 2, 1, 2, 3], [0.9, 1, 0.4, null, 0, 0]);
  const curve = await analytics.getAudienceRetention('offline');
  assert.deepEqual(curve.points.map(p => p.audienceWatchRatio), [0, 1.4]);
  data.columnHeaders.pop();
  assert.equal((await analytics.getAudienceRetention('offline')).available, false);
  const engine = learning.sceneRetention;
  assert.equal(engine.normalizePoints([null, {}, ...curve.points, ...curve.points]).length, 2);
  assert.equal(engine.normalizePoints([{ ...curve.points[0], audienceWatchRatio: null }]).length, 0);
};
