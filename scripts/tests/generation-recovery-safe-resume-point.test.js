const test = require('node:test');
const assert = require('node:assert/strict');
const { GenerationRecoveryService } = require('../../utils/generation-recovery-service');

test('resumePoint handles null checkpoints and malformed entries safely', () => {
  const service = new GenerationRecoveryService({});

  assert.equal(service.resumePoint(null), 'strategy');
  assert.equal(service.resumePoint('invalid'), 'strategy');
  assert.equal(
    service.resumePoint([
      null,
      'bad-entry',
      { stage: 'strategy', status: 'completed' },
      { stage: 'script', status: 'failed' }
    ]),
    'script'
  );
});
