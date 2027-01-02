const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  if (request === './ffmpeg') {
    return { runFFmpeg: async () => {} };
  }
  if (request === './video-providers') {
    return { VideoProviderRegistry: class {}, DEFAULT_PROVIDER_ORDER: ['slideshow'], safeModelError: e => e };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { MediaGenerationService } = require('../../utils/media-generation-service');
const svc = new MediaGenerationService({});

// Null section and null item entries must not crash buildScenePlan
const plan = svc.buildScenePlan(
  {
    mainContent: {
      sections: [
        null,
        { title: 'Part 1', items: [null, { title: 'Step A', description: 'Desc A' }, undefined] },
        { title: 'Part 2', content: 'Plain text' }
      ]
    }
  },
  [],
  { clipDuration: 8, maxGeneratedSeconds: 32 }
);

assert.equal(plan.length, 2);
assert.equal(plan[0].label, 'Part 1');
assert.match(plan[0].prompt, /Step A Desc A/);
assert.equal(plan[1].label, 'Part 2');

console.log('media-generation-scene-plan-null: PASS');
