'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === '../utils/logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === '../utils/ai-text-service') return { AITextService: class FakeText {} };
    if (request === '../utils/channel-editorial-context') {
      return { editorialPillars: () => [], editorialNarrativeMode: () => 'standard' };
    }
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

test('ContentStrategyAgent.parseAIJsonResponse extracts balanced JSON when prose contains braces', () => {
  const { ContentStrategyAgent } = loadAgent();
  const parsed = ContentStrategyAgent.prototype.parseAIJsonResponse(
    'Note {v1}: {"topic":"Memory","angle":"Why {cues} work","keywords":["cue"]} {end}'
  );
  assert.deepEqual(parsed, { topic: 'Memory', angle: 'Why {cues} work', keywords: ['cue'] });
});
