const assert = require('assert');
const Module = require('module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => ({});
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

const { composeFlowPrompt, buildFlowMetadata } = require('../../utils/scene-repair-service');

// 1. composeFlowPrompt with null flow must not throw
const prompt = composeFlowPrompt(null, 'Opening', 'Hello');
assert(prompt.includes('Opening'));
assert(prompt.includes('Hello'));

// 2. buildFlowMetadata with null rawScene and null script must not throw
const meta = buildFlowMetadata(null, 0, 1, null);
assert.strictEqual(meta.visualType, 'story_scene');
assert(typeof meta.characterRef === 'string' && meta.characterRef.length > 0);
assert(typeof meta.setting === 'string' && meta.setting.length > 0);

console.log('scene-repair-safe-flow-helpers: PASS');
