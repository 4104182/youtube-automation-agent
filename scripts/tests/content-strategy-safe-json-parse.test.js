'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'googleapis') return { google: {} };
    if (request === '../utils/logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === '../utils/ai-text-service') return { AITextService: class FakeText {} };
    if (request === '../utils/channel-editorial-context') return { buildEditorialPromptContext: () => ({}), describeChannelIdentity: () => '' };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/content-strategy-agent');
    delete require.cache[resolved];
    return require('../../agents/content-strategy-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('ContentStrategyAgent.analyzeCompetitors tolerates malformed JSON in settings and row metadata', async () => {
  const { ContentStrategyAgent } = loadAgent();
  const validId = 'UC' + 'a'.repeat(22);
  const agent = new ContentStrategyAgent({
    async getSetting() { return '{corrupted-json'; },
    async getAllRows() {
      return [
        { external_id: 'not-a-channel-id', metadata: '{bad' },
        { external_id: 'not-a-channel-id', metadata: null },
        { external_id: validId, metadata: '{}' }
      ];
    }
  }, {});
  agent.getChannelVideos = async () => [];
  agent.analyzeVideoPerformance = () => ({ videoCount: 0 });

  const result = await agent.analyzeCompetitors();
  assert.equal(result.length, 1);
  assert.equal(result[0].channelId, validId);
});
