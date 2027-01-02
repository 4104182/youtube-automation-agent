const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
const routes = {};
const fakeService = {
  shot: async () => null,
  safePath: async p => p
};
Module._load = function (request, parent, isMain) {
  if (request === 'express') {
    return { raw: () => (_req, _res, next) => next && next() };
  }
  if (request === './manual-production-service') {
    return { ManualProductionService: class { constructor() { return fakeService; } } };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { registerManualProductionAPI } = require('../../utils/manual-production-api');

const studio = {
  db: {},
  scenes: {},
  app: {
    get: (path, ...handlers) => { routes[`GET ${path}`] = handlers[handlers.length - 1]; },
    post: (path, ...handlers) => { routes[`POST ${path}`] = handlers[handlers.length - 1]; },
    patch: (path, ...handlers) => { routes[`PATCH ${path}`] = handlers[handlers.length - 1]; },
    put: (path, ...handlers) => { routes[`PUT ${path}`] = handlers[handlers.length - 1]; }
  }
};

registerManualProductionAPI(studio, (_req, _res, next) => next && next());

async function run() {
  const handler = routes['GET /api/content/:id/manual-flow/shots/:shotId/asset'];
  assert.ok(handler, 'asset route must be registered');

  let statusCode = null;
  let body = null;
  const res = {
    status: code => { statusCode = code; return res; },
    json: payload => { body = payload; return res; },
    sendFile: () => { throw new Error('sendFile must not be called for missing shot'); }
  };

  await handler({ params: { id: 'p1', shotId: 'missing' } }, res);
  assert.equal(statusCode, 404);
  assert.deepEqual(body, { error: 'Exact imported media is unavailable' }, 'must return domain 404 message instead of raw TypeError');

  console.log('manual-production-api-missing-shot: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
