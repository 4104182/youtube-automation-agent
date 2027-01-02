'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  return origLoad.apply(this, arguments);
};

const { GrowthExperimentService } = require('../../utils/growth-experiment-service');

test('approve rejects null input with 409 EXPERIMENT_CONFIRMATION_REQUIRED', async () => {
  const db = {
    async getGrowthExperiment() { return { id: 'exp-1', status: 'draft' }; }
  };
  const service = new GrowthExperimentService(db, {}, {});

  await assert.rejects(
    () => service.approve('exp-1', null),
    (err) => {
      assert.equal(err.status, 409);
      assert.equal(err.code, 'EXPERIMENT_CONFIRMATION_REQUIRED');
      return true;
    }
  );
});

test('start rejects null input with 409 EXPERIMENT_CONFIRMATION_REQUIRED', async () => {
  const db = {
    async getGrowthExperiment() { return { id: 'exp-1', status: 'approved', approvedAt: '2027-01-01T00:00:00Z' }; }
  };
  const service = new GrowthExperimentService(db, {}, {});

  await assert.rejects(
    () => service.start('exp-1', null),
    (err) => {
      assert.equal(err.status, 409);
      assert.equal(err.code, 'EXPERIMENT_CONFIRMATION_REQUIRED');
      return true;
    }
  );
});
