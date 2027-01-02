'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './video-providers') {
    return { VideoProviderRegistry: class {}, DEFAULT_PROVIDER_ORDER: [], safeModelError: e => String(e) };
  }
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  if (request === './ffmpeg') return { runFFmpeg: async () => {} };
  return origLoad.apply(this, arguments);
};

const { MediaGenerationService } = require('../../utils/media-generation-service');

test('buildScenePlan skips null sections and handles malformed items/steps safely', () => {
  const service = new MediaGenerationService({}, {}, {});
  const plan = service.buildScenePlan(
    {
      mainContent: {
        sections: [
          null,
          { title: 'Valid Items', items: [null, { title: 'Step 1', description: 'Details' }] },
          { title: 'Bad Items', items: 'not-an-array' }
        ]
      }
    },
    [],
    { clipDuration: 8, maxGeneratedSeconds: 60 }
  );

  assert.equal(plan.length, 2);
  assert.equal(plan[0].label, 'Valid Items');
  assert.match(plan[0].prompt, /Step 1 Details/);
  assert.equal(plan[1].label, 'Bad Items');
});
