'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'openai') {
    return class OpenAI {};
  }
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { AITextService } = require('../../utils/ai-text-service');

test('generateClaude throws domain error instead of TypeError when response JSON is null', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() { return null; }
  });
  try {
    const service = new AITextService({
      aiProvider: { provider: 'anthropic', apiKey: 'test-key', model: 'claude-test' }
    });
    await assert.rejects(
      () => service.generateClaude('test-key', 'hello', 128),
      (err) => {
        assert.equal(err.message, 'Anthropic response was incomplete or refused');
        return true;
      }
    );
  } finally {
    global.fetch = originalFetch;
  }
});
