'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { AutonomousChannelOperator } = require('../../utils/autonomous-channel-operator');

test('cancel skips null entries and entries without jobId', async () => {
  const requestedJobIds = [];
  const updatedJobs = [];
  let updatedRun = null;

  const db = {
    async getOperatorRun() {
      return {
        id: 'run-1',
        status: 'running',
        generatedJobs: [
          null,
          { jobId: null, topic: 'queued idea' },
          { jobId: 'job-42', topic: 'active idea' }
        ]
      };
    },
    async getGenerationJob(id) {
      requestedJobIds.push(id);
      return { id, status: 'running' };
    },
    async updateGenerationJob(id, changes) {
      updatedJobs.push({ id, changes });
    },
    async updateOperatorRun(id, changes) {
      updatedRun = { id, ...changes };
      return updatedRun;
    }
  };

  const operator = new AutonomousChannelOperator(db);
  const result = await operator.cancel('run-1');

  assert.deepEqual(requestedJobIds, ['job-42']);
  assert.equal(updatedJobs.length, 1);
  assert.equal(updatedJobs[0].id, 'job-42');
  assert.equal(result.status, 'cancelling');
  assert.equal(result.cancelRequested, true);
});
