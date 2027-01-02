const assert = require('node:assert/strict');
const Module = require('node:module');

const middlewares = [];
const routes = [];
const fakeExpress = { raw: () => (req, res, next) => next() };

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') return fakeExpress;
  if (request === './flowpilot-service') {
    return {
      FlowPilotService: class {
        async pairing() { return { origin: 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }; }
        async authenticate(token, origin) {
          if (token === 'secret-token' && origin === 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') {
            return { origin, token };
          }
          const err = new Error('FlowPilot pairing authentication required');
          err.status = 401;
          throw err;
        }
      },
    };
  }
  return originalLoad.apply(this, arguments);
};

const { registerFlowPilotAPI } = require('../../utils/flowpilot-api');
const app = {
  use: (path, fn) => middlewares.push({ path, fn }),
  get: (path, ...handlers) => routes.push({ method: 'GET', path, handlers }),
  post: (path, ...handlers) => routes.push({ method: 'POST', path, handlers }),
  put: (path, ...handlers) => routes.push({ method: 'PUT', path, handlers }),
};

registerFlowPilotAPI({ app, db: {}, sceneStudio: {} }, (req, res, next) => next());

const bridgeAuth = middlewares.find((m) => m.path.endsWith('/flowpilot/bridge')).fn;

async function callMiddleware(authorization) {
  let statusCode = 200;
  let body = null;
  let nextCalled = false;
  const req = {
    path: '/poll',
    method: 'POST',
    get: (name) => {
      const k = name.toLowerCase();
      if (k === 'origin') return 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      if (k === 'authorization') return authorization;
      return undefined;
    },
  };
  const res = {
    set: () => {},
    vary: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (payload) => { body = payload; return res; },
    end: () => res,
  };
  await bridgeAuth(req, res, () => { nextCalled = true; });
  return { statusCode, body, nextCalled, pair: req.flowpilotPair };
}

(async () => {
  const valid = await callMiddleware('Bearer secret-token');
  assert.equal(valid.nextCalled, true);
  assert.equal(valid.statusCode, 200);

  const missingScheme = await callMiddleware('secret-token');
  assert.equal(missingScheme.nextCalled, false, 'raw token without Bearer scheme must be rejected');
  assert.equal(missingScheme.statusCode, 401);

  const emptyBearer = await callMiddleware('Bearer ');
  assert.equal(emptyBearer.nextCalled, false);
  assert.equal(emptyBearer.statusCode, 401);

  const extraToken = await callMiddleware('Bearer secret-token extra');
  assert.equal(extraToken.nextCalled, false);
  assert.equal(extraToken.statusCode, 401);

  console.log('flowpilot-api-require-bearer: PASS');
})();
