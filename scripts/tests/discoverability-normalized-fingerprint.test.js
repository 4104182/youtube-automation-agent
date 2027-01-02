'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === './discoverability-adapters/darkzseo') return { DarkzSEOAdapter: class FakeAdapter {} };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/discoverability-service');
    delete require.cache[resolved];
    return require('../../utils/discoverability-service');
  } finally {
    Module._load = origLoad;
  }
}

test('normalizeReport computes identical fingerprint for defaulted and explicit normalized findings', () => {
  const { DiscoverabilityService } = loadService();
  const service = new DiscoverabilityService({}, { adapter: {}, logger: {} });

  const normalized = service.normalizeReport({
    findings: [
      {},
      { ruleId: 'unknown', message: 'Discoverability review required' },
    ],
  }, 'youtube');

  assert.equal(normalized.findings[0].ruleId, 'unknown');
  assert.equal(normalized.findings[0].message, 'Discoverability review required');
  assert.equal(normalized.findings[0].fingerprint, normalized.findings[1].fingerprint);
});
