const assert = require('assert');
const Module = require('module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'winston') {
    return {
      createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }),
      format: { combine() {}, timestamp() {}, errors() {}, json() {}, colorize() {}, simple() {}, printf() {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  if (request === 'chalk') {
    return new Proxy({}, { get: () => (s) => s });
  }
  return origLoad.apply(this, arguments);
};

const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

const engine = new ChannelLearningEngine({});

// 1. null report and null context must not throw
const nullAttrs = engine.extractAttributes(null, null);
assert.strictEqual(nullAttrs.topic, '');
assert.strictEqual(nullAttrs.pillar, 'unknown');
assert.strictEqual(nullAttrs.surface, 'long_form');
assert.strictEqual(nullAttrs.thumbnailStyle, 'unknown');

// 2. undefined context must not throw
const undefAttrs = engine.extractAttributes({ videoDetails: { title: 'Short Title' } });
assert.strictEqual(undefAttrs.titleLength, 'concise');

console.log('channel-learning-safe-extract-attributes: PASS');
