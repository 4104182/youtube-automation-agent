const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { AutonomousChannelOperator } = require('../../utils/autonomous-channel-operator');

async function checkCase(label, returnedValue) {
  const updates = [];
  const db = {
    updateOperatorRun: async (_id, patch) => { updates.push(patch); return patch; },
    getOperatorRun: async () => ({ id: 'run1', status: 'running', plan: [] })
  };
  const op = new AutonomousChannelOperator(db, {
    researchAndPlan: async () => returnedValue,
    notify: async () => null
  });
  await assert.rejects(
    () => op.execute('run1', { id: 'strat1', status: 'active' }),
    /Research did not produce any usable content ideas/,
    `${label}: expected domain error instead of raw TypeError`
  );
  const failed = updates.find(u => u.status === 'failed');
  assert.ok(failed, `${label}: run should be marked failed`);
  assert.equal(failed.error, 'Research did not produce any usable content ideas');
}

async function run() {
  await checkCase('null result', null);
  await checkCase('missing plan', { research: {} });
  await checkCase('non-array plan', { research: {}, plan: 'invalid' });
  console.log('autonomous-operator-safe-plan: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
