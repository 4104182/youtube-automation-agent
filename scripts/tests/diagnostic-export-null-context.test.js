const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nativeDiagnostic } = require('../../integrations/flowpilot-local/extension/lib/diagnostic-export');

test('nativeDiagnostic handles null context without throwing', () => {
  const result = nativeDiagnostic({ jobs: [] }, null, 1700000000000);
  assert.equal(result, null);
});

test('nativeDiagnostic handles valid context normally', () => {
  const result = nativeDiagnostic(
    { jobs: [{ id: 'studio_job1', status: 'submitted', studio: { jobId: 'job1', contractHash: 'a'.repeat(64) } }] },
    { studioJobId: 'job1', pending: { id: 'job1', contractHash: 'a'.repeat(64) }, record: { extensionJobId: 'studio_job1', contractHash: 'a'.repeat(64) } },
    1700000000000
  );
  assert.equal(result?.studioJobId, 'job1');
  assert.equal(result?.stage, 'submitted');
});
