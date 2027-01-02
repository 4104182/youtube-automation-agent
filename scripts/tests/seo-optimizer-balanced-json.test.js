'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === '../utils/logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === '../utils/ai-text-service') return { AITextService: class FakeText {} };
    if (request === '../utils/channel-editorial-context') return { buildEditorialPromptContext: () => ({}), describeChannelIdentity: () => '' };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/seo-optimizer-agent');
    delete require.cache[resolved];
    return require('../../agents/seo-optimizer-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('SEOOptimizerAgent.parseAIJsonResponse extracts balanced JSON when prose contains braces', () => {
  const { SEOOptimizerAgent } = loadAgent();
  const parsed = SEOOptimizerAgent.prototype.parseAIJsonResponse(
    'Note {v1}: {"title":"Hello","description":"World {ok}","tags":["a"]} {end}'
  );
  assert.deepEqual(parsed, { title: 'Hello', description: 'World {ok}', tags: ['a'] });
});
