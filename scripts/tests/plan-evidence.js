const assert = require('node:assert/strict');
const { ContentStrategyAgent } = require('../../agents/content-strategy-agent');
const { GrowthExperimentService } = require('../../utils/growth-experiment-service');
const { AnalyticsOptimizationAgent } = require('../../agents/analytics-optimization-agent');

module.exports = async function planEvidence() {
  const agent = new ContentStrategyAgent({
    getAllRows: async sql => sql.includes('content_strategies') ? [{ topic: 'Old   Topic' }] : [],
    getSetting: async () => null,
    listLearningRecommendations: async () => ['pending', 'approved'].map(status => ({
      status, category: 'audience_demand', proposedChange: {
        target: 'future_topics', topic: status + ' question', angle: 'Show the practical steps'
      }
    }))
  }, {});
  const signal = { title: 'Useful automation', publisher: 'Studio', url: 'https://example.org/demo', viewCount: 1000000 };
  const trends = agent.mergeTrendData([signal, signal], []);
  assert.equal(trends[0].score, 1);
  agent.analyzeTrends = async () => {
    agent.trendingTopics = [{ topic: 'Useful automation', evidence: [
      signal, signal, { url: 'invalid' }, { ...signal, url: 'https://example.org/two' }
    ] }];
  };
  agent.generateAutonomousPlanWithAI = async () => [null, { topic: 'OLD topic' }, { topic: 'A fresh idea', sourceUrls: ['https://example.org/unverified'] }];
  const { plan, research } = await agent.researchAndPlanChannel({ videos_per_run: 2, contentPillars: ['Explainers'] });
  assert.equal(research.signals[0].videoSourceCount, 2);
  assert.equal(research.signals[0].namedPublisherCount, 1);
  assert.deepEqual(plan.map(item => item.topic), ['A fresh idea', 'approved question']);
  assert.equal(plan[1].angle, 'Show the practical steps');
  assert.deepEqual(plan[0].sourceUrls, []);
  const analytics = new AnalyticsOptimizationAgent({}, {});
  analytics.youtubeAnalytics = { reports: { query: async () => ({ data: { rows: [] } }) } };
  const thumbnailMetrics = await analytics.analyzeThumbnailPerformance('fixture');
  assert.equal(thumbnailMetrics.available, false);
  const insights = await analytics.generateInsights({}, { views: {}, watchTime: {}, engagement: {} }, thumbnailMetrics, {});
  assert.ok(!insights.some(item => item.category === 'thumbnail'));
  analytics.youtubeAnalytics.reports.query = async () => ({ data: { rows: [['one', 20, 100, 20], ['two', 90, 900, 10]] } });
  const views = await analytics.getViewsAnalytics('fixture');
  assert.equal(views.averageCTR, 11);
  assert.equal(analytics.learning.normalizeMetrics({ analytics: { views }, thumbnailMetrics }).ctr, 11);
  const experiments = new GrowthExperimentService({
    listExperimentSamples: async () => [], updateExperimentArm: async () => {}
  }, { analyzeVideoPerformance: async () => ({
    thumbnailMetrics, analytics: { views: { totalViews: 12 }, watchTime: { averageViewPercentage: 55 } }
  }) });
  await assert.rejects(experiments.captureMetrics('fixture'), { code: 'EXPERIMENT_EVIDENCE_UNAVAILABLE' });
  const control = { id: 1, isControl: true, result: { impressions: 200, clicks: 10, ctr: 5, averageViewPercentage: 40 } };
  for (const arms of [[control], [control, { id: 2, result: { ...control.result, clicks: 201, ctr: 100.5 } }]]) {
    assert.equal((await experiments.evaluate({ id: 'fixture', arms, minImpressions: 100, guardrails: {} })).winnerArmId, null);
  }
};
