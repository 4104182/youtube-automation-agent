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

// 1. calculateBaseline with null snapshots and null entries
const nullBase = engine.calculateBaseline(null);
assert.strictEqual(nullBase.views, null);
const sparseBase = engine.calculateBaseline([null, { metrics: { views: 100 } }, { metrics: null }]);
assert.strictEqual(sparseBase.views, 100);

// 2. calculateDeltas with null metrics / baseline
assert.deepStrictEqual(engine.calculateDeltas(null, { views: 100 }), {});
assert.deepStrictEqual(engine.calculateDeltas({ views: 150 }, null), { views: null });
assert.deepStrictEqual(engine.calculateDeltas({ views: 150 }, { views: 100 }), { views: 50 });

console.log('channel-learning-safe-baseline-deltas: PASS');
