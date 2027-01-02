'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadEngine() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/channel-learning-engine');
    delete require.cache[resolved];
    return require('../../utils/channel-learning-engine');
  } finally {
    Module._load = origLoad;
  }
}

test('ChannelLearningEngine.getCreativeMemory tolerates malformed generation setting JSON', async () => {
  const { ChannelLearningEngine } = loadEngine();
  const engine = new ChannelLearningEngine({
    async getAllRows() {
      return [{ id: 'rec-1', evidence: JSON.stringify({ channelId: 'default', firstParty: true }) }];
    },
    async getSetting() { return '{corrupted-json'; },
    parseLearningRecommendation(row) {
      return { id: row.id, evidence: JSON.parse(row.evidence) };
    }
  });

  const items = await engine.getCreativeMemory('default');
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'rec-1');
});
