const assert = require('assert');
const Module = require('module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'winston') {
    return {
      createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }),
      format: { combine() {}, timestamp() {}, errors() {}, json() {}, colorize() {}, simple() {}, printf() {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  if (request === 'chalk') {
    return new Proxy({}, { get: () => (s) => s });
  }
  return origLoad.apply(this, arguments);
};

const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

const engine = new ChannelLearningEngine({});

// 1. null report and null context must not throw
const nullResult = engine.normalizeMetrics(null, null);
assert.strictEqual(nullResult.views, 0);
assert.strictEqual(nullResult.impressions, null);
assert.strictEqual(nullResult.productionCost, null);
assert.strictEqual(nullResult.netRevenue, null);
assert.strictEqual(nullResult.roi, null);

// 2. nested null sub-objects on report must not throw
const nestedNullResult = engine.normalizeMetrics({
  analytics: { views: null, watchTime: null, engagement: null, outcomes: null },
  thumbnailMetrics: null,
  performance: null,
}, { productionCost: null });
assert.strictEqual(nestedNullResult.views, 0);
assert.strictEqual(nestedNullResult.watchMinutes, 0);
assert.strictEqual(nestedNullResult.engagementRate, 0);
assert.strictEqual(nestedNullResult.performanceScore, 0);
assert.strictEqual(nestedNullResult.costComplete, false);

console.log('channel-learning-safe-normalize-metrics: PASS');
