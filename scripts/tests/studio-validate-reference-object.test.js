const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateContract } = require('../../integrations/flowpilot-local/extension/lib/studio');

test('validateContract rejects null or non-object references with validation error', () => {
  const base = {
    id: 'job_1',
    pairId: 'pair_1',
    productionId: 'prod_1',
    sceneId: 'scene_1',
    sceneRevision: 1,
    promptSha256: 'a'.repeat(64),
    contractHash: 'b'.repeat(64),
    prompt: 'A quiet room.',
    mode: 'Image',
    ratio: '16:9',
    outputs: 1,
    downloadName: 'mdus-job_1',
    authorization: { generation: true, rightsConfirmed: true },
    references: [null]
  };

  assert.throws(
    () => validateContract(base, 'pair_1'),
    err => !(err instanceof TypeError) && /Studio reference is invalid/.test(err.message)
  );
});
