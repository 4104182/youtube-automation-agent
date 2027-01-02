'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger' || request === '../utils/logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    }
    if (request === '../agents/content-strategy-agent') {
      return { ContentStrategyAgent: class FakeStrategy {} };
    }
    if (request === '../agents/script-writer-agent') return { ScriptWriterAgent: class FakeWriter {} };
    if (request === 'sharp') return () => ({});
    if (request === './credential-manager') {
      return { CredentialManager: class FakeCredentials {} };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/channel-intelligence-service');
    delete require.cache[resolved];
    return require('../../utils/channel-intelligence-service');
  } finally {
    Module._load = origLoad;
  }
}

test('ChannelIntelligenceService.fetchPublic enforces HTTPS and rejects invalid URLs before fetch', async () => {
  const { ChannelIntelligenceService } = loadService();
  let fetchCalled = false;
  const service = new ChannelIntelligenceService({}, {
    fetch: async () => {
      fetchCalled = true;
      return { ok: true, status: 200, body: null };
    }
  });

  await assert.rejects(
    service.fetchPublic('http://example.com/insecure'),
    error => error.status === 400
  );
  await assert.rejects(
    service.fetchPublic('not-a-valid-url'),
    error => error.status === 400
  );
  assert.equal(fetchCalled, false, 'invalid or non-HTTPS URL must be rejected before fetch');
});

test('ChannelIntelligenceService.fetchPublic guards missing body and preserves error when reader.cancel fails', async () => {
  const { ChannelIntelligenceService } = loadService();
  const emptyService = new ChannelIntelligenceService({}, {
    fetch: async () => ({ ok: true, status: 200, body: null })
  });
  await assert.rejects(
    emptyService.fetchPublic('https://www.youtube.com/watch?v=empty'),
    error => error.status === 502 && /empty/i.test(error.message)
  );

  const oversizeService = new ChannelIntelligenceService({}, {
    fetch: async () => ({
      ok: true,
      status: 200,
      body: {
        getReader() {
          return {
            async read() {
              return { done: false, value: new Uint8Array(4 * 1024 * 1024 + 1) };
            },
            async cancel() {
              throw new Error('stream already closed');
            }
          };
        }
      }
    })
  });
  await assert.rejects(
    oversizeService.fetchPublic('https://www.youtube.com/watch?v=abc'),
    error => error.status === 502 && /exceeded 4 MB/.test(error.message)
  );
});
