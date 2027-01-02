const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let capturedTags;
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') {
    return { raw: () => (_req, _res, next) => next && next() };
  }
  if (request === './creator-studio-service') {
    return {
      CreatorStudioService: class {
        async uploadAsset(_body, meta) { capturedTags = meta.tags; return { ok: true }; }
      }
    };
  }
  return origLoad.apply(this, arguments);
};

const { registerCreatorStudioAPI } = require('../../utils/creator-studio-api');

test('POST /assets/upload coerces non-array x-asset-tags JSON values to []', async () => {
  const routes = {};
  const app = {
    get() {},
    post(route, ...handlers) { routes[`POST ${route}`] = handlers.at(-1); },
    put() {},
    patch() {},
    delete() {}
  };
  registerCreatorStudioAPI({ app, db: {} }, (_req, _res, next) => next && next());
  const uploadHandler = routes['POST /api/studio/assets/upload'];
  assert.ok(uploadHandler, 'upload handler registered');

  for (const headerVal of ['null', '{}', '42', '"oops"']) {
    capturedTags = undefined;
    const req = {
      body: Buffer.from('abc'),
      get(name) {
        if (name.toLowerCase() === 'x-asset-tags') return headerVal;
        return undefined;
      }
    };
    const res = {
      status() { return this; },
      json() { return this; }
    };
    await uploadHandler(req, res);
    assert.deepEqual(capturedTags, [], `expected [] for x-asset-tags: ${headerVal}`);
  }
});
