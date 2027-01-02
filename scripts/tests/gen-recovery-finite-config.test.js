'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { GenerationRecoveryService } = require('../../utils/generation-recovery-service');

test('GenerationRecoveryService falls back to safe finite defaults for invalid maxAttempts/baseDelayMs', async () => {
  const service = new GenerationRecoveryService(
    {
      async getGenerationCheckpoint() { return null; },
      async saveGenerationCheckpoint() {}
    },
    { maxAttempts: 'invalid', baseDelayMs: 'oops' }
  );
  assert.equal(service.maxAttempts, 2);
  assert.equal(service.baseDelayMs, 1000);

  const result = await service.run('job-1', 'strategy', 10, async () => ({ topic: 'demo' }));
  assert.deepEqual(result, { topic: 'demo' });
});
