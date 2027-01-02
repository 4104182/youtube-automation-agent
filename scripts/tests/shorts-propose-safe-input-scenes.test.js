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

const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

(async () => {
  const existing = [{ id: 'clip-1', status: 'proposed' }];
  const svc = new ShortsRepurposingService({
    listShortClips: async () => existing,
    replaceShortClips: async (_id, clips) => clips,
  }, {});

  // 1. propose with null input returns existing clips instead of throwing TypeError
  svc.requireSource = async () => ({ scenes: [] });
  const res1 = await svc.propose('prod-1', null);
  assert.strictEqual(res1, existing);

  // 2. propose with null entry inside bundle.scenes throws 409 (not TypeError)
  const svc2 = new ShortsRepurposingService({
    listShortClips: async () => [],
    replaceShortClips: async (_id, clips) => clips,
  }, {});
  svc2.requireSource = async () => ({
    scenes: [null, { id: 's1', assetPath: '/tmp/a.png', status: 'ready', narrationStatus: 'current' }],
  });
  await assert.rejects(
    () => svc2.propose('prod-1', {}),
    (err) => err.status === 409 && /Every source scene must be rebuilt/i.test(err.message)
  );

  console.log('shorts-propose-safe-input-scenes: PASS');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
