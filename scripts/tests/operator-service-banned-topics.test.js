const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  if (request === 'axios') {
    return {};
  }
  return origLoad.call(this, request, parent, isMain);
};

const { OperatorService } = require('../../utils/operator-service');

async function run() {
  const service = new OperatorService({ getAllRows: async () => [], getRow: async () => ({ count: 0 }) });
  service.fileExists = async () => true;

  const production = {
    seo: { title: 'Clean Video Title', description: 'A'.repeat(60), tags: ['one', 'two', 'three'] },
    script: {
      title: 'Clean Video Title',
      fullScript: 'Hello world.   This script has normal indentation and spaces. ' + 'x'.repeat(200)
    },
    assets: { audio: { path: '/tmp/audio.mp3' }, finalVideo: { path: '/tmp/video.mp4' } },
    scenes: []
  };

  // Whitespace-only banned topic must NOT trigger a false-positive brand_policy block
  const res = await service.runQualityChecks(production, { bannedTopics: ['   ', '', null, undefined, '  forbidden  '] });
  const brandPolicy = res.checks.find(c => c.id === 'brand_policy');
  assert.ok(brandPolicy, 'brand_policy check must exist');
  assert.equal(brandPolicy.passed, true, 'whitespace-only banned topic must not fail brand_policy');

  // Actual banned term (with surrounding whitespace in profile) must still fail
  const failingRes = await service.runQualityChecks(production, { bannedTopics: ['  indentation  '] });
  const failingPolicy = failingRes.checks.find(c => c.id === 'brand_policy');
  assert.equal(failingPolicy.passed, false);

  console.log('operator-service-banned-topics: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
