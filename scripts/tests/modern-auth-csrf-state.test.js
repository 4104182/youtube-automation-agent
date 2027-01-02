const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let requestHandler = null;
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'chalk') {
    const fn = s => String(s);
    fn.bold = fn;
    return { green: fn, red: fn, cyan: fn, gray: fn, blue: fn, yellow: fn };
  }
  if (request === 'googleapis') return { google: { auth: { OAuth2: class {} } } };
  if (request === 'http') {
    return {
      createServer(handler) {
        requestHandler = handler;
        return {
          once() {},
          listen(_port, _host, cb) { cb(); },
          close() {}
        };
      }
    };
  }
  if (request === 'fs') {
    return {
      writeFileSync() {},
      chmodSync() {},
      readFileSync: () => JSON.stringify({
        youtube: { client_id: 'id', client_secret: 'sec', redirect_uris: ['http://127.0.0.1:8085/callback'] }
      })
    };
  }
  return origLoad.apply(this, arguments);
};

const { ModernAuth } = require('../../modern-auth');

test('ModernAuth rejects callback with missing or mismatched CSRF state', async () => {
  const auth = new ModernAuth();
  auth.expectedState = 'a'.repeat(64);
  let exchanged = 0;
  let resolved = false;
  auth.resolveAuth = () => { resolved = true; };
  auth.rejectAuth = () => {};

  const oauth2Client = {
    async getToken() {
      exchanged += 1;
      return { tokens: { access_token: 'tok' } };
    }
  };
  await auth.startTempServer(
    { uri: 'http://127.0.0.1:8085/callback', hostname: '127.0.0.1', port: 8085, pathname: '/callback' },
    oauth2Client
  );

  const makeRes = () => ({
    statusCode: 200,
    headers: {},
    body: '',
    writeHead(code, headers) { this.statusCode = code; this.headers = headers || {}; },
    end(body) { this.body = body || ''; }
  });

  // Missing state
  const missingRes = makeRes();
  await requestHandler({ url: '/callback?code=test-code' }, missingRes);
  assert.equal(missingRes.statusCode, 400);
  assert.equal(exchanged, 0);

  // Wrong state
  const wrongRes = makeRes();
  await requestHandler({ url: '/callback?code=test-code&state=wrong' }, wrongRes);
  assert.equal(wrongRes.statusCode, 400);
  assert.equal(exchanged, 0);

  // Valid state succeeds once
  const okRes = makeRes();
  await requestHandler({ url: `/callback?code=test-code&state=${'a'.repeat(64)}` }, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.equal(exchanged, 1);
  assert.equal(resolved, true);

  // Replay rejected
  const replayRes = makeRes();
  await requestHandler({ url: `/callback?code=test-code&state=${'a'.repeat(64)}` }, replayRes);
  assert.equal(replayRes.statusCode, 400);
  assert.equal(exchanged, 1);
});
