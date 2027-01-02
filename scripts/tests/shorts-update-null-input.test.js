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
  let receivedChanges = null;
  const svc = new ShortsRepurposingService({
    updateShortClip: async (_id, changes) => {
      receivedChanges = changes;
      return { id: 'clip-1', ...changes };
    },
  }, {});
  svc.requireClip = async () => ({ id: 'clip-1', status: 'proposed', layout: 'blur' });

  const result = await svc.update('prod-1', 'clip-1', null);
  assert.deepStrictEqual(receivedChanges, {});
  assert.strictEqual(result.id, 'clip-1');

  console.log('shorts-update-null-input: PASS');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
