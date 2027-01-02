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
  if (request === 'axios') {
    return {};
  }
  return origLoad.apply(this, arguments);
};

const { OperatorService } = require('../../utils/operator-service');

(async () => {
  const service = new OperatorService({
    getRow: async () => ({ count: 0 }),
    getAllRows: async () => [],
  });
  service.fileExists = async () => true;

  // 1. Null entries inside production.scenes must not throw
  const resultWithNull = await service.runQualityChecks({
    seo: { title: 'Test Title', description: 'A'.repeat(60), tags: ['a', 'b', 'c'] },
    script: { fullScript: 'B'.repeat(220) },
    assets: { finalVideo: { path: '/tmp/fake.mp4' }, thumbnail: { path: '/tmp/fake.jpg', simulated: true } },
    scenes: [null, { assetPath: '/tmp/s1.png', status: 'ready', narrationStatus: 'current', audioPath: '/tmp/a1.mp3' }],
  });
  assert(Array.isArray(resultWithNull.checks), 'Expected checks array');

  // 2. Non-array production.scenes must not throw
  const resultNonArray = await service.runQualityChecks({
    seo: { title: 'Test Title', description: 'A'.repeat(60), tags: ['a', 'b', 'c'] },
    script: { fullScript: 'B'.repeat(220) },
    assets: { finalVideo: { path: '/tmp/fake.mp4' }, thumbnail: { path: '/tmp/fake.jpg', simulated: true } },
    scenes: 'invalid',
  });
  assert(Array.isArray(resultNonArray.checks), 'Expected checks array for non-array scenes');

  console.log('operator-service-safe-scenes: PASS');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
