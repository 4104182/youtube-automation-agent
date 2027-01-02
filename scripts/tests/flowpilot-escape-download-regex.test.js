'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'sharp') return () => ({});
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/flowpilot-service');
    delete require.cache[resolved];
    return require('../../utils/flowpilot-service');
  } finally {
    Module._load = origLoad;
  }
}

test('FlowPilotService.updateStatus escapes regex metacharacters in downloadName', async () => {
  const { FlowPilotService } = loadService();
  const fakeDb = {
    async executeQuery() { return { changes: 1 }; },
    async getSetting() { return null; }
  };
  const service = new FlowPilotService(fakeDb, {});
  const job = {
    id: 'job-1',
    state: 'running',
    pair_id: 'pair-1',
    extension_job_id: 'ext-1',
    contract: { downloadName: 'mdus-job.1' },
    receipt: null,
    nativeDiagnostic: null
  };
  service.currentPair = async () => ({ id: 'pair-1' });
  service.getJob = async () => job;
  service.identity = () => 'ext-1';
  service.publicJob = j => j;

  await assert.rejects(
    service.updateStatus('pair-1', 'job-1', {
      status: 'completed',
      receipt: { downloadId: 1, filename: 'mdus-jobX1.png', size: 123 }
    }),
    error => error.status === 400
  );
});
