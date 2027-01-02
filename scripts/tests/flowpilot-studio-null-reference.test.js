'use strict';
const assert = require('node:assert/strict');
const FlowStudio = require('../../integrations/flowpilot-local/extension/lib/studio');

const HASH = 'a'.repeat(64);
const baseContract = {
  id: 'job_1',
  pairId: 'pair_1',
  productionId: 'prod_1',
  sceneId: 'scene_1',
  sceneRevision: 1,
  promptSha256: HASH,
  contractHash: HASH,
  prompt: 'A quiet room.',
  mode: 'Image',
  ratio: '16:9',
  outputs: 1,
  downloadName: 'scene_1',
  authorization: { generation: true, rightsConfirmed: true },
  references: [null]
};

let failed = false;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed = true;
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

check('validateContract rejects null reference entry with domain error', () => {
  assert.throws(
    () => FlowStudio.validateContract(baseContract, 'pair_1'),
    /A Studio reference is invalid or larger than FlowPilot's 8 MB limit\./
  );
});

check('validateContract rejects primitive reference entry with domain error', () => {
  assert.throws(
    () => FlowStudio.validateContract({ ...baseContract, references: ['bad'] }, 'pair_1'),
    /A Studio reference is invalid or larger than FlowPilot's 8 MB limit\./
  );
});

check('assertFreshSettings handles null contract without TypeError', () => {
  assert.doesNotThrow(() => FlowStudio.assertFreshSettings(null));
});

if (failed) process.exit(1);
