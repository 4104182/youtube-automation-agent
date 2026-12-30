const assert = require('node:assert/strict');
const test = require('node:test');
const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

const engine = new ChannelLearningEngine({});
const strategy = { primary_kpi: 'subscribers', target_window_days: 28 };
const current = () => new Date().toISOString();
const summaryFor = metrics => engine.buildOutcomeSummary(
  [{ measuredAt: current(), metrics }],
  strategy
);

for (const [label, value] of [['false', false], ['whitespace string', '   '], ['array', []]]) {
  test(`netSubscribers ${label} is not a measured subscriber value`, () => {
    const summary = summaryFor({ netSubscribers: value });
    assert.equal(summary.available, false);
    assert.equal(summary.observed, null);
    assert.equal(summary.measuredVideoCount, 0);
    assert.equal(summary.coverage.subscribers.measured, 0);
    assert.equal(summary.economics.netSubscribers, null);
  });
}

test('a measured zero is preserved next to missing values', () => {
  const summary = engine.buildOutcomeSummary([
    { measuredAt: current(), metrics: { netSubscribers: false } },
    { measuredAt: current(), metrics: { netSubscribers: '   ' } },
    { measuredAt: current(), metrics: { netSubscribers: 0 } }
  ], strategy);
  assert.equal(summary.available, true);
  assert.equal(summary.observed, 0);
  assert.equal(summary.measuredVideoCount, 1);
  assert.equal(summary.coverage.subscribers.measured, 1);
  assert.equal(summary.coverage.subscribers.total, 3);
  assert.equal(summary.economics.netSubscribers, 0);
});

test('numeric strings are accepted and negative values are preserved', () => {
  const zero = summaryFor({ netSubscribers: '0' });
  assert.equal(zero.available, true);
  assert.equal(zero.observed, 0);
  assert.equal(zero.measuredVideoCount, 1);
  const negative = summaryFor({ netSubscribers: -1 });
  assert.equal(negative.available, true);
  assert.equal(negative.observed, -1);
  assert.equal(negative.measuredVideoCount, 1);
  assert.equal(negative.economics.netSubscribers, -1);
  const numericString = summaryFor({ netSubscribers: ' 3 ' });
  assert.equal(numericString.observed, 3);
  assert.equal(numericString.measuredVideoCount, 1);
});
