'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadOperator() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/autonomous-channel-operator');
    delete require.cache[resolved];
    return require('../../utils/autonomous-channel-operator');
  } finally {
    Module._load = origLoad;
  }
}

test('AutonomousChannelOperator.start rejects concurrent double-start before activeRuns is populated', async () => {
  const { AutonomousChannelOperator } = loadOperator();
  let created = 0;
  let releaseCheck;
  const checkGate = new Promise(resolve => { releaseCheck = resolve; });
  const op = new AutonomousChannelOperator({
    async getActiveOperatorRun() { await checkGate; return null; },
    async createOperatorRun() { created += 1; return { id: `run-${created}` }; }
  });
  op.execute = async () => {};

  const p1 = op.start({ id: 'strat-1', status: 'active' });
  const p2 = op.start({ id: 'strat-1', status: 'active' });
  releaseCheck();

  const results = await Promise.allSettled([p1, p2]);
  const fulfilled = results.filter(r => r.status === 'fulfilled');
  const rejected = results.filter(r => r.status === 'rejected');
  assert.equal(fulfilled.length, 1, 'exactly one start should succeed');
  assert.equal(rejected.length, 1, 'concurrent start should be rejected with 409');
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(created, 1, 'createOperatorRun must be called only once');
});
