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
      return {
        editorialPillars: () => [],
        editorialNarrativeMode: () => 'standard',
        EVIDENCE_TIERS: {},
        EVIDENCE_POLICY: {},
        VISUAL_POLICY: {},
      };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/script-writer-agent');
    delete require.cache[resolved];
    return require('../../agents/script-writer-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('ScriptWriterAgent.parseAIJsonResponse extracts balanced JSON when prose contains braces', () => {
  const { ScriptWriterAgent } = loadAgent();
  const parsed = ScriptWriterAgent.prototype.parseAIJsonResponse(
    'Draft {v1}: {"title":"Hook","body":"Check {step 1}","sections":["intro"]} {end}'
  );
  assert.deepEqual(parsed, { title: 'Hook', body: 'Check {step 1}', sections: ['intro'] });
});
