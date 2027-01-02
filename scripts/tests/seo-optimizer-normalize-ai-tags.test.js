const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../utils/logger') {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  if (request === '../utils/ai-text-service') {
    return { AITextService: class { isAvailable() { return false; } } };
  }
  return origLoad.apply(this, arguments);
};

const { SEOOptimizerAgent } = require('../../agents/seo-optimizer-agent');

test('normalizeAITags skips non-string tag values and handles null strategy safely', () => {
  const agent = new SEOOptimizerAgent({}, {});

  assert.deepEqual(
    agent.normalizeAITags([null, undefined, 42, {}, '  valid tag  ', 'valid tag', 'second'], {}),
    ['valid tag', 'second']
  );

  assert.deepEqual(agent.normalizeAITags([], null), []);
  assert.deepEqual(agent.normalizeAITags([], { keywords: [null, 'kw1', ''] }), ['kw1']);
});
