const assert = require('node:assert/strict');
const { AITextService } = require('../../utils/ai-text-service');

module.exports = async function claudeContract() {
  assert.throws(() => new AITextService({ aiProvider: { provider: 'anthropic' } }), /explicit model/);
  const service = new AITextService({ aiProvider: { provider: 'anthropic', apiKey: 'offline', model: 'fixture' } });
  assert.equal(service.isAvailable(), true);
  const { SetupWalkthrough } = require('../../walkthrough');
  const inquirer = require('inquirer');
  const wizard = new SetupWalkthrough();
  wizard.cm = { hasAITextProvider: () => false, saveCredentials: () => assert.fail('Unexpected save') };
  wizard.openBrowser = () => {};
  wizard.validateAIKey = () => assert.fail('Unexpected validation request');
  const prompt = inquirer.prompt;
  const answers = { providerId: 'openai', apiKey: 'fixture', model: 'fixture', allowProbe: false };
  try {
    inquirer.prompt = async ([question]) => {
      if (question.name === 'allowProbe') assert.equal(question.default, false);
      return { [question.name]: answers[question.name] };
    };
    await wizard.stepAIProvider();
  } finally {
    inquirer.prompt = prompt;
  }
  const original = globalThis.fetch;
  let count = 0;
  try {
    globalThis.fetch = async (url, options) => {
      count++;
      assert.equal(url, 'https://api.anthropic.com/v1/messages');
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers['x-api-key'], 'offline');
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'fixture');
      assert.equal(body.max_tokens, 24);
      const input = body.messages[0].content;
      if (input === 'busy') return { ok: false, status: 429 };
      const content = input === 'empty' ? [] : [{ type: 'thinking', text: 'ignore' }, { type: 'text', text: 'ok' }];
      return { ok: true, json: async () => ({ stop_reason: input === 'empty' ? 'end_turn' : input, content }) };
    };
    const ask = input => service.generateText(input, { maxTokens: 24 });
    assert.equal(await ask('end_turn'), 'ok');
    await assert.rejects(ask('max_tokens'), /incomplete/);
    await assert.rejects(ask('refusal'), /refused/);
    await assert.rejects(ask('busy'), /HTTP 429/);
    await assert.rejects(ask('empty'), /empty response/);
    await assert.rejects(service.generateText('skip', { maxTokens: 0 }), /budget/);
    assert.equal(count, 5);
  } finally {
    globalThis.fetch = original;
  }
};
