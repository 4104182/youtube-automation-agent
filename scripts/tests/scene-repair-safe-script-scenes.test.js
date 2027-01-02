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

const { scriptScenes } = require('../../utils/scene-repair-service');

// 1. null script matches empty object behavior instead of throwing TypeError
assert.deepStrictEqual(scriptScenes(null), scriptScenes({}));

// 2. null/non-object entries inside script.scenes are skipped cleanly
const scenes = scriptScenes({
  scenes: [null, { label: 'Beat 1', scriptText: 'Action starts.' }, undefined],
});
assert.strictEqual(scenes.length, 1);
assert.strictEqual(scenes[0].label, 'Beat 1');
assert.strictEqual(scenes[0].scriptText, 'Action starts.');

console.log('scene-repair-safe-script-scenes: PASS');
