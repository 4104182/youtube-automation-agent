const assert = require('node:assert/strict');
const Module = require('node:module');

const routes = [];
const captured = [];
const fakeExpress = { raw: () => (req, res, next) => next() };

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') return fakeExpress;
  if (request === './flowpilot-service') {
    return {
      FlowPilotService: class {
        async importResult(pair, id, identity) {
          captured.push(identity);
          return { targetKind: identity.target?.kind || 'story_scene', productionId: 'p1' };
        }
      },
    };
  }
  return originalLoad.apply(this, arguments);
};

const { registerFlowPilotAPI } = require('../../utils/flowpilot-api');
const app = {
  use: () => {},
  get: () => {},
  post: () => {},
  put: (path, ...handlers) => routes.push({ method: 'PUT', path, handlers }),
};

registerFlowPilotAPI({ app, db: {}, scenes: {}, refreshContentReview: async () => {} }, (req, res, next) => next());

const putRoute = routes.find((r) => r.path.endsWith('/jobs/:id/result'));
const handler = putRoute.handlers[putRoute.handlers.length - 1];

async function invoke(headers) {
  let statusCode = 200;
  let body = null;
  const req = {
    params: { id: 'job-1' },
    body: Buffer.from('img'),
    flowpilotPair: { id: 'pair-1' },
    get: (name) => headers[name.toLowerCase()],
  };
  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (payload) => { body = payload; return res; },
  };
  await handler(req, res);
  return { statusCode, body };
}

(async () => {
  for (const bad of [undefined, '', '0', '-1', '1.5', 'abc', '9007199254740993']) {
    const res = await invoke({ 'x-target-kind': 'character_reference', 'x-master-id': 'm1', 'x-master-revision': bad });
    assert.equal(res.statusCode, 400, `expected 400 for x-master-revision=${String(bad)}`);
    assert.match(res.body.error, /x-master-revision/);
  }

  captured.length = 0;
  const ok = await invoke({ 'x-target-kind': 'character_reference', 'x-master-id': 'm1', 'x-master-revision': '2', 'x-reference-slot': 'front' });
  assert.equal(ok.statusCode, 200);
  assert.equal(captured[0].target.masterRevision, 2);

  console.log('flowpilot-api-validate-master-revision: PASS');
})();
