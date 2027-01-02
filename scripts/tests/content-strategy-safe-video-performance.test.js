const assert = require('node:assert/strict');
const Module = require('node:module');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'chalk') {
    const fn = (s) => String(s);
    return new Proxy(fn, { get: () => fn });
  }
  if (['googleapis', 'axios', 'openai', 'winston'].includes(request)) {
    return {
      google: { youtube: () => ({}) },
      createLogger: () => ({ info: () => {}, warn: () => {}, error: () => {}, debug: () => {} }),
      format: { combine: () => {}, timestamp: () => {}, json: () => {}, printf: () => {}, colorize: () => {}, simple: () => {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  return originalLoad.apply(this, arguments);
};

const { ContentStrategyAgent } = require('../../agents/content-strategy-agent');
const agent = Object.create(ContentStrategyAgent.prototype);

assert.deepEqual(agent.analyzeVideoPerformance('not-an-array'), { topTopics: [], avgViews: 0, frequency: 0 });
assert.deepEqual(agent.analyzeVideoPerformance([null, {}, { snippet: {} }]), { topTopics: [], avgViews: 0, frequency: 0 });

const mixed = agent.analyzeVideoPerformance([
  null,
  { snippet: { title: null } },
  {
    id: 'vid1',
    snippet: { title: 'Habit formation psychology', channelTitle: 'Ch', publishedAt: '2027-01-01T00:00:00Z' },
    statistics: { viewCount: '100' },
  },
]);
assert.equal(mixed.avgViews, 100);
assert.equal(mixed.frequency, 1);
assert.ok(mixed.topTopics.length > 0);

console.log('content-strategy-safe-video-performance: PASS');
