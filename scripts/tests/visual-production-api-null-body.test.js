'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') {
    return { raw: () => (_req, _res, next) => next() };
  }
  return origLoad.apply(this, arguments);
};

const { registerVisualProductionAPI } = require('../../utils/visual-production-api');

test('POST /api/visual-production/proofs handles null/missing req.body without TypeError', async () => {
  const routes = new Map();
  const service = {
    dataRoot: '/tmp',
    async createProof(candidate) {
      if (candidate?.key !== 'birch_problem') {
        const err = new Error('Select the current birch connection candidate for this proof');
        err.status = 400;
        throw err;
      }
      return { ok: true };
    }
  };
  const studio = {
    scenes: { proofService: () => service },
    app: {
      get: () => {},
      put: () => {},
      post: (path, ...handlers) => routes.set(path, handlers[handlers.length - 1])
    },
    getChannelIntelligence: async () => ({ recommendations: async () => [] })
  };

  registerVisualProductionAPI(studio, (_req, _res, next) => next());
  const handler = routes.get('/api/visual-production/proofs');
  let statusCode = null;
  let payload = null;
  const res = {
    status(code) { statusCode = code; return this; },
    json(body) { payload = body; return this; }
  };

  await handler({ body: undefined }, res);
  assert.equal(statusCode, 400);
  assert.equal(payload.error, 'Select the current birch connection candidate for this proof');
});
