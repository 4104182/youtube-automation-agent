'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'googleapis') return { google: {} };
    if (request === '../utils/logger' || request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/analytics-optimization-agent');
    delete require.cache[resolved];
    return require('../../agents/analytics-optimization-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('AnalyticsOptimizationAgent.calculateAverageScore skips reports without finite scores', () => {
  const { AnalyticsOptimizationAgent } = loadAgent();
  const avg = AnalyticsOptimizationAgent.prototype.calculateAverageScore([
    { performance: { score: 80 } },
    { performance: { score: undefined } },
    { performance: null },
    { performance: { score: 60 } }
  ]);
  assert.equal(avg, 70);
  assert.equal(AnalyticsOptimizationAgent.prototype.calculateAverageScore([{ performance: {} }]), 0);
  assert.equal(AnalyticsOptimizationAgent.prototype.calculateAverageScore([]), 0);
});
