const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let lastAuthOpts = null;
const routes = new Map();
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') {
    return () => ({
      get: (p, handler) => routes.set(p, handler)
    });
  }
  if (request === 'chalk') {
    const fn = s => String(s);
    fn.bold = fn;
    return { green: fn, red: fn, cyan: fn, gray: fn, blue: { underline: fn }, yellow: fn };
  }
  if (request === 'googleapis') {
    return {
      google: {
        auth: {
          OAuth2: class {
            generateAuthUrl(opts) {
              lastAuthOpts = opts;
              return `https://accounts.google.com/o/oauth2/v2/auth?state=${opts.state || ''}`;
            }
          }
        }
      }
    };
  }
  if (request === 'fs') {
    return {
      readFileSync: () => JSON.stringify({
        youtube: { client_id: 'id', client_secret: 'sec', redirect_uris: ['http://127.0.0.1:8080/auth/callback'] }
      })
    };
  }
  return origLoad.apply(this, arguments);
};

const mod = require('../../oauth-server');

test('OAuthServer enforces cryptographic CSRF state on /auth/callback', async () => {
  assert.equal(typeof mod.OAuthServer, 'function');
  const oauth = new mod.OAuthServer();
  oauth.generateAuthUrl();

  assert.equal(typeof lastAuthOpts?.state, 'string');
  assert.ok(lastAuthOpts.state.length >= 32);

  let exchanged = false;
  oauth.exchangeCodeForTokens = async () => { exchanged = true; };
  oauth.server = { close() {} };
  oauth.startMainApplication = () => {};

  const callback = routes.get('/auth/callback');
  const makeRes = () => ({
    statusCode: 200,
    body: '',
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; }
  });

  // Missing state must be rejected with 400
  const missingStateRes = makeRes();
  await callback({ query: { code: 'abc' } }, missingStateRes);
  assert.equal(missingStateRes.statusCode, 400);
  assert.equal(exchanged, false);

  // Wrong state must be rejected with 400
  const wrongStateRes = makeRes();
  await callback({ query: { code: 'abc', state: 'wrong' } }, wrongStateRes);
  assert.equal(wrongStateRes.statusCode, 400);
  assert.equal(exchanged, false);

  // Non-string code must be rejected with 400
  const arrayCodeRes = makeRes();
  await callback({ query: { code: ['a', 'b'], state: lastAuthOpts.state } }, arrayCodeRes);
  assert.equal(arrayCodeRes.statusCode, 400);
  assert.equal(exchanged, false);

  // Matching state succeeds once
  const okRes = makeRes();
  await callback({ query: { code: 'valid-code', state: lastAuthOpts.state } }, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.equal(exchanged, true);

  // Replay with same state must be rejected
  const replayRes = makeRes();
  await callback({ query: { code: 'valid-code', state: lastAuthOpts.state } }, replayRes);
  assert.equal(replayRes.statusCode, 400);
});
