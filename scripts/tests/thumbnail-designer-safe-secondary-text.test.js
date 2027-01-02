const assert = require('node:assert/strict');
const Module = require('node:module');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'chalk') {
    const fn = (s) => String(s);
    return new Proxy(fn, { get: () => fn });
  }
  if (['sharp', 'canvas', 'axios', 'openai', 'winston'].includes(request)) {
    return {
      createLogger: () => ({ info: () => {}, warn: () => {}, error: () => {}, debug: () => {} }),
      format: { combine: () => {}, timestamp: () => {}, json: () => {}, printf: () => {}, colorize: () => {}, simple: () => {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  return originalLoad.apply(this, arguments);
};

const { ThumbnailDesignerAgent } = require('../../agents/thumbnail-designer-agent');
const agent = Object.create(ThumbnailDesignerAgent.prototype);

assert.equal(agent.generateSecondaryText(null), 'MUST WATCH');
assert.equal(agent.generateSecondaryText(undefined), 'MUST WATCH');
assert.equal(agent.generateSecondaryText({ metadata: null }), 'MUST WATCH');
assert.equal(agent.generateSecondaryText({ metadata: { strategy: null } }), 'MUST WATCH');
assert.equal(agent.generateSecondaryText({ metadata: { strategy: { contentType: 'Tutorial' } } }), 'STEP BY STEP');
assert.equal(agent.generateSecondaryText({ metadata: { strategy: { contentType: 'List' } } }), "YOU WON'T BELIEVE #1");
assert.equal(agent.generateSecondaryText({ metadata: { strategy: { contentType: 'Review' } } }), 'HONEST REVIEW');

console.log('thumbnail-designer-safe-secondary-text: PASS');
