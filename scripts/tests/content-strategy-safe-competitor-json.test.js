const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  if (request === '../utils/ai-text-service') return { AITextService: class { isAvailable() { return false; } } };
  return origLoad.apply(this, arguments);
};

const { ContentStrategyAgent } = require('../../agents/content-strategy-agent');

test('analyzeCompetitors handles corrupted generation JSON and malformed tracked row metadata safely', async () => {
  const prevEnv = process.env.COMPETITOR_CHANNELS;
  process.env.COMPETITOR_CHANNELS = '';
  try {
    const validChannelId = 'UC' + 'a'.repeat(22);
    const db = {
      async getSetting() { return 'not-valid-json'; },
      async getAllRows() {
        return [
          null,
          { external_id: '@handle', metadata: '{bad json' },
          { external_id: '@nullmeta', metadata: 'null' },
          { external_id: '@okhandle', metadata: JSON.stringify({ verifiedChannelId: validChannelId }) }
        ];
      }
    };
    const agent = new ContentStrategyAgent(db, {});
    const seen = [];
    agent.getChannelVideos = async (id) => {
      seen.push(id);
      return [];
    };

    const result = await agent.analyzeCompetitors();
    assert.deepEqual(seen, [validChannelId]);
    assert.equal(result.length, 1);
    assert.equal(result[0].channelId, validChannelId);
  } finally {
    if (prevEnv === undefined) delete process.env.COMPETITOR_CHANNELS;
    else process.env.COMPETITOR_CHANNELS = prevEnv;
  }
});
