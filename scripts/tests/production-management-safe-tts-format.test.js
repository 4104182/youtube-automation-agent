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
  if (request === '../utils/ai-video-generator') {
    return { AIVideoGenerator: class {} };
  }
  if (request === '../utils/scene-repair-service') {
    return { SceneRepairService: class {}, scriptScenes: () => [] };
  }
  return origLoad.apply(this, arguments);
};

const { ProductionManagementAgent } = require('../../agents/production-management-agent');

const agent = new ProductionManagementAgent({}, {});

// 1. Null entry inside script.scenes should be skipped cleanly
const scenesResult = agent.formatScriptForTTS({
  scenes: [null, { scriptText: 'First spoken line.' }, undefined, { narration: '[stage direction]' }],
});
assert.strictEqual(scenesResult, 'First spoken line.\n');

// 2. Null entries and non-array steps/items/recap inside mainContent & conclusion should not throw
const sectionsResult = agent.formatScriptForTTS({
  mainContent: [
    null,
    { content: ['Keep this line.', null, '[cue]'] },
    { steps: [null, { title: 'Step 1: Mix well', description: 'Stir slowly.', tip: 'Use a wooden spoon.' }] },
    { steps: 'not-an-array' },
    { items: [null, { title: 'Salt', description: 'A pinch.' }] },
    { items: { bad: true } },
    { content: 'Single paragraph.' },
  ],
  conclusion: {
    recap: 'not-an-array',
    finalThought: 'Thanks for watching.',
  },
});
assert(sectionsResult.includes('Keep this line.'));
assert(sectionsResult.includes('Mix well. Stir slowly.'));
assert(sectionsResult.includes('Use a wooden spoon.'));
assert(sectionsResult.includes('Salt. A pinch.'));
assert(sectionsResult.includes('Single paragraph.'));
assert(sectionsResult.includes('Thanks for watching.'));

// 3. null/undefined script should return empty string cleanly
assert.strictEqual(agent.formatScriptForTTS(null), '');

console.log('production-management-safe-tts-format: PASS');
