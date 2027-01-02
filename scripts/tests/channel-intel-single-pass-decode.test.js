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
    if (request === 'openai') return class FakeOpenAI {};
    if (request === 'sharp') return () => ({});
    if (request === './credential-manager') return { CredentialManager: class FakeCreds {} };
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

test('inspectMetadata decodes HTML entities in a single pass without double-unescaping', async () => {
  const { ChannelIntelligenceService } = loadService();
  let savedMetadata = null;
  const db = {
    async executeQuery(_sql, params) {
      savedMetadata = JSON.parse(params[0]);
    },
  };
  const service = new ChannelIntelligenceService(db);
  service.getReference = async () => ({
    id: 'ref-1',
    kind: 'channel',
    archived: false,
    canonical_url: 'https://www.youtube.com/channel/UC1234567890123456789012',
    metadata: {},
    reviewStates: {},
  });
  service.fetchPublic = async () =>
    '<meta property="og:title" content="A &amp;lt;tag&amp;gt; &amp;quot;hi&amp;quot; &lt;ok&gt;">' +
    '<meta property="og:description" content="R&amp;D &amp;#39;test&#39;">';

  await service.inspectMetadata('ref-1');

  assert.equal(savedMetadata.title, 'A &lt;tag&gt; &quot;hi&quot; <ok>');
  assert.equal(savedMetadata.description, "R&D &#39;test'");
});
