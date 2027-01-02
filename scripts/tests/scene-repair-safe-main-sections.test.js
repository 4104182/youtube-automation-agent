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

// 1. Null/non-object entries in mainContent, blank/null duration, and non-array conclusion.recap
const scenes = scriptScenes({
  mainContent: [
    null,
    { title: 'Point A', content: 'Detail A.', duration: null },
    { title: 'Point B', content: 'Detail B.', duration: '' },
    { title: 'Point C', content: 'Detail C.', duration: '12s' },
    { title: 'Point D', content: 'Detail D.', duration: 8 },
  ],
  conclusion: {
    recap: 'not-an-array',
    finalThought: 'Wrap up.',
  },
});

assert.strictEqual(scenes.length, 5);
assert.strictEqual(scenes[0].label, 'Point A');
assert.strictEqual(scenes[0].duration, undefined, 'Expected null duration to stay undefined, not 0');
assert.strictEqual(scenes[1].duration, undefined, 'Expected empty string duration to stay undefined, not 0');
assert.strictEqual(scenes[2].duration, 12);
assert.strictEqual(scenes[3].duration, 8);
assert.strictEqual(scenes[4].label, 'Conclusion');
assert.strictEqual(scenes[4].scriptText, 'Wrap up.');

console.log('scene-repair-safe-main-sections: PASS');
