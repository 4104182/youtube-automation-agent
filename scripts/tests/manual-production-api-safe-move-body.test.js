const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let capturedPayload = null;
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') return { raw: () => (_req, _res, next) => next() };
  if (request === './manual-production-service') {
    return {
      ManualProductionService: class {
        async status() { return { ok: true }; }
        async shots() { return null; }
        async restructure(_id, payload, kind) {
          capturedPayload = { payload, kind };
          return { moved: true };
        }
      }
    };
  }
  return origLoad.apply(this, arguments);
};

const { registerManualProductionAPI } = require('../../utils/manual-production-api');

test('manual-production-api handles malformed move req.body and non-array manifest shots safely', async () => {
  const routes = new Map();
  const app = {
    get: (p, ...handlers) => routes.set(`GET ${p}`, handlers.at(-1)),
    post: (p, ...handlers) => routes.set(`POST ${p}`, handlers.at(-1)),
    patch: (p, ...handlers) => routes.set(`PATCH ${p}`, handlers.at(-1)),
    put: (p, ...handlers) => routes.set(`PUT ${p}`, handlers.at(-1))
  };
  registerManualProductionAPI({ app, db: {}, scenes: {} }, (_req, _res, next) => next());

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  });

  const moveHandler = routes.get('POST /api/content/:id/manual-flow/shots/:shotId/move');
  const moveRes = makeRes();
  await moveHandler({ params: { id: 'p1', shotId: 's1' }, body: 'bad' }, moveRes);
  assert.equal(moveRes.statusCode, 200);
  assert.deepEqual(capturedPayload.payload, { shotId: 's1' });
  assert.equal(capturedPayload.kind, 'move');

  const manifestHandler = routes.get('GET /api/content/:id/manual-flow/manifest');
  const manifestRes = makeRes();
  await manifestHandler({ params: { id: 'p1' } }, manifestRes);
  assert.equal(manifestRes.statusCode, 200);
  assert.deepEqual(manifestRes.body.result.shots, []);
});
