'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'axios') return {};
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  return origLoad.apply(this, arguments);
};

const { OperatorService } = require('../../utils/operator-service');

test('runQualityChecks handles null entries and non-array discoverability.findings', async () => {
  const service = new OperatorService({}, {});
  const production = {
    seo: { title: 'Valid Title', description: 'A'.repeat(60), tags: ['a', 'b', 'c'] },
    script: { fullScript: 'B'.repeat(220) },
    assets: { finalVideo: { path: null } },
    discoverability: {
      status: 'completed',
      findings: [null, { severity: 'HIGH', reviewStatus: 'open' }]
    }
  };

  const result = await service.runQualityChecks(production);
  const disc = result.checks.find(c => c.id === 'discoverability');
  assert.equal(disc.passed, false);
  assert.match(disc.message, /1 high-priority discoverability finding/);

  const resultNonArray = await service.runQualityChecks({
    ...production,
    discoverability: { status: 'completed', findings: 'malformed' }
  });
  const disc2 = resultNonArray.checks.find(c => c.id === 'discoverability');
  assert.equal(disc2.passed, true);
});
