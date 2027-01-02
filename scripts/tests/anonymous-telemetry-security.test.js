'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { AnonymousTelemetry } = require('../../utils/anonymous-telemetry');

function makeDb() {
  const settings = new Map();
  return {
    async getSetting(key) {
      return settings.get(key) ?? null;
    },
    async setSetting(key, value) {
      settings.set(key, value);
    }
  };
}

test('AnonymousTelemetry.emit disables HTTP redirects and passes an AbortSignal', async () => {
  const prevEnabled = process.env.ANONYMOUS_TELEMETRY_ENABLED;
  const prevEndpoint = process.env.ANONYMOUS_TELEMETRY_ENDPOINT;
  const prevFetch = global.fetch;

  process.env.ANONYMOUS_TELEMETRY_ENABLED = 'true';
  process.env.ANONYMOUS_TELEMETRY_ENDPOINT = 'https://telemetry.example.invalid/v1/events';

  let captured = null;
  global.fetch = async (url, init) => {
    captured = { url, init };
    return { ok: true, status: 204 };
  };

  try {
    const telemetry = new AnonymousTelemetry(makeDb(), null);
    const result = await telemetry.emit('setup_ready', '2027-01-02T00:00:00.000Z');
    assert.deepEqual(result, { sent: true });
    assert.equal(captured.url, 'https://telemetry.example.invalid/v1/events');
    assert.equal(captured.init.redirect, 'error');
    assert.ok(captured.init.signal instanceof AbortSignal);
  } finally {
    global.fetch = prevFetch;
    if (prevEnabled === undefined) delete process.env.ANONYMOUS_TELEMETRY_ENABLED;
    else process.env.ANONYMOUS_TELEMETRY_ENABLED = prevEnabled;
    if (prevEndpoint === undefined) delete process.env.ANONYMOUS_TELEMETRY_ENDPOINT;
    else process.env.ANONYMOUS_TELEMETRY_ENDPOINT = prevEndpoint;
  }
});
