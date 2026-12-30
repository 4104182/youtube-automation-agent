const assert = require('node:assert/strict');
const test = require('node:test');
const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

const engine = new ChannelLearningEngine({});
const strategy = { primary_kpi: 'views', target_window_days: 28, target_value: 100 };

const snapshot = (measuredAt, views, attrs = {}) => ({
  measuredAt,
  metrics: { views },
  contentAttributes: { pillar: 'fixture', format: 'list', provider: 'manual', ...attrs }
});

test('future snapshots are excluded from the reporting window and breakdowns', () => {
  const now = Date.now();
  const summary = engine.buildOutcomeSummary([
    snapshot(new Date(now - 86400000).toISOString(), 10),
    snapshot(new Date(now + 86400000).toISOString(), 999)
  ], strategy);
  assert.equal(summary.observed, 10);
  assert.equal(summary.snapshotCount, 1);
  assert.equal(summary.measuredVideoCount, 1);
  assert.equal(summary.breakdowns.pillar.length, 1);
  assert.equal(summary.breakdowns.pillar[0].total, 10);
  assert.equal(summary.coverage.subscribers.total, 1);
});

test('future snapshots using measured_at are excluded too', () => {
  const now = Date.now();
  const summary = engine.buildOutcomeSummary([
    { measured_at: new Date(now - 3600000).toISOString(), metrics: { views: 4, netSubscribers: 2 } },
    { measured_at: new Date(now + 3600000).toISOString(), metrics: { views: 500, netSubscribers: 999 } }
  ], { primary_kpi: 'subscribers', target_window_days: 7 });
  assert.equal(summary.snapshotCount, 1);
  assert.equal(summary.measuredVideoCount, 1);
  assert.equal(summary.economics.netSubscribers, 2);
});

test('snapshots before the cutoff remain excluded', () => {
  const now = Date.now();
  const summary = engine.buildOutcomeSummary([
    snapshot(new Date(now - 40 * 86400000).toISOString(), 100),
    snapshot(new Date(now - 2 * 86400000).toISOString(), 3)
  ], strategy);
  assert.equal(summary.observed, 3);
  assert.equal(summary.snapshotCount, 1);
});
