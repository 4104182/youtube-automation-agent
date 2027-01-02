'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './ffmpeg') return { checkFFmpeg: async () => true, runFFmpeg: async () => ({ stderr: '' }) };
    if (request === './youtube-metadata-validator') return { validateYouTubeMetadata: () => ({ valid: true, warnings: [], errors: [] }) };
    if (request === './media-generation-service') return { MediaGenerationService: class FakeMedia {} };
    if (request === './video-providers') return { VideoProviderRegistry: class FakeRegistry {} };
    if (request === './ai-text-service') return { AITextService: class FakeText {} };
    if (request === './ai-video-generator') return { AIVideoGenerator: class FakeVideo {} };
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/production-readiness-service');
    delete require.cache[resolved];
    return require('../../utils/production-readiness-service');
  } finally {
    Module._load = origLoad;
  }
}

test('ProductionReadinessService.safeError redacts client_secret and API key headers', () => {
  const { ProductionReadinessService } = loadService();
  const service = new ProductionReadinessService({}, {});
  const leaked = new Error('OAuth failed client_secret=GOCSPX-supersecret123&state=ok; xi-api-key: el_live_abc123; x-api-key=ant_secret_456');
  const redacted = service.safeError(leaked);
  assert.ok(!redacted.includes('GOCSPX-supersecret123'), 'client_secret must be redacted');
  assert.ok(!redacted.includes('el_live_abc123'), 'xi-api-key must be redacted');
  assert.ok(!redacted.includes('ant_secret_456'), 'x-api-key must be redacted');
  assert.ok(redacted.includes('client_secret=[redacted]'));
});
