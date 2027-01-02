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

async function run() {
  const prevClip = process.env.VIDEO_CLIP_DURATION;
  const prevMax = process.env.VIDEO_MAX_GENERATED_SECONDS;
  try {
    delete process.env.VIDEO_CLIP_DURATION;
    delete process.env.VIDEO_MAX_GENERATED_SECONDS;

    // stored 0 must NOT fall back to 60
    const svcZeroStored = new MediaGenerationService({ getAllSettings: async () => ({ video_max_generated_seconds: 0 }) });
    const zeroStored = await svcZeroStored.settings();
    assert.equal(zeroStored.maxGeneratedSeconds, 0, 'stored video_max_generated_seconds=0 must stay 0');

    // env '0' must NOT fall back to 60
    process.env.VIDEO_MAX_GENERATED_SECONDS = '0';
    const svcZeroEnv = new MediaGenerationService({ getAllSettings: async () => ({ video_max_generated_seconds: 30 }) });
    const zeroEnv = await svcZeroEnv.settings();
    assert.equal(zeroEnv.maxGeneratedSeconds, 0, 'VIDEO_MAX_GENERATED_SECONDS=0 must stay 0');

    // invalid strings must fall back to defaults instead of NaN
    process.env.VIDEO_CLIP_DURATION = 'abc';
    process.env.VIDEO_MAX_GENERATED_SECONDS = 'not-a-number';
    const bad = await svcZeroEnv.settings();
    assert.equal(bad.clipDuration, 8, 'invalid VIDEO_CLIP_DURATION must fall back to 8');
    assert.equal(bad.maxGeneratedSeconds, 60, 'invalid VIDEO_MAX_GENERATED_SECONDS must fall back to 60');

    // empty string falls back to default instead of 0
    process.env.VIDEO_CLIP_DURATION = '';
    process.env.VIDEO_MAX_GENERATED_SECONDS = '   ';
    const empty = await svcZeroEnv.settings();
    assert.equal(empty.clipDuration, 8);
    assert.equal(empty.maxGeneratedSeconds, 60);

    // valid positive values clamped to min
    process.env.VIDEO_CLIP_DURATION = '1';
    process.env.VIDEO_MAX_GENERATED_SECONDS = '-5';
    const clamped = await svcZeroEnv.settings();
    assert.equal(clamped.clipDuration, 3);
    assert.equal(clamped.maxGeneratedSeconds, 0);

    console.log('media-generation-settings: PASS');
  } finally {
    if (prevClip === undefined) delete process.env.VIDEO_CLIP_DURATION; else process.env.VIDEO_CLIP_DURATION = prevClip;
    if (prevMax === undefined) delete process.env.VIDEO_MAX_GENERATED_SECONDS; else process.env.VIDEO_MAX_GENERATED_SECONDS = prevMax;
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
