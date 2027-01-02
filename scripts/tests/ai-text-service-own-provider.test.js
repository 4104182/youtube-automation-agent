const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'openai') {
    return class OpenAI { constructor(opts) { this.opts = opts; } };
  }
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { AITextService } = require('../../utils/ai-text-service');

test('ignores prototype keys as aiProvider.provider', () => {
  const prevEnv = {};
  for (const key of [
    'OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'MOONSHOT_API_KEY',
    'MIMO_API_KEY', 'GLM_API_KEY', 'DEEPSEEK_API_KEY',
    'MINIMAX_TEXT_API_KEY', 'GEMINI_API_KEY'
  ]) {
    prevEnv[key] = process.env[key];
    delete process.env[key];
  }
  try {
    const svc = new AITextService({ aiProvider: { provider: 'toString', apiKey: 'test-key' } });
    assert.equal(svc.isAvailable(), false);
    assert.equal(svc.client, null);
  } finally {
    for (const [key, val] of Object.entries(prevEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  }
});
