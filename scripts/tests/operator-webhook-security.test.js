'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

test('OperatorService.notify disables redirects, bounds payload size, and rejects non-HTTP webhook URLs', async () => {
  const prevWebhook = process.env.NOTIFICATION_WEBHOOK_URL;
  const origLoad = Module._load;
  const calls = [];
  const warns = [];

  Module._load = function (request, parent, isMain) {
    if (request === 'axios') {
      return {
        async post(url, data, config) {
          calls.push({ url, data, config });
          return { status: 200 };
        }
      };
    }
    if (request === './logger') {
      return {
        Logger: class FakeLogger {
          warn(msg) { warns.push(msg); }
          info() {}
          error() {}
          debug() {}
        }
      };
    }
    return origLoad.apply(this, arguments);
  };

  try {
    const resolved = require.resolve('../../utils/operator-service');
    delete require.cache[resolved];
    const { OperatorService } = require('../../utils/operator-service');

    const db = {
      async getSetting() { return 'true'; },
      async createNotification() { return 'notif-1'; }
    };
    const service = new OperatorService(db);

    process.env.NOTIFICATION_WEBHOOK_URL = 'file:///etc/passwd';
    await service.notify({ title: 'T', message: 'M' });
    assert.equal(calls.length, 0, 'non-HTTP(S) webhook URL must not be posted');
    assert.equal(warns.length, 1);

    process.env.NOTIFICATION_WEBHOOK_URL = 'https://hooks.example.test/notify';
    await service.notify({ title: 'Hello', message: 'World' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://hooks.example.test/notify');
    assert.equal(calls[0].config.timeout, 5000);
    assert.equal(calls[0].config.maxRedirects, 0);
    assert.equal(calls[0].config.maxBodyLength, 1024 * 1024);
    assert.equal(calls[0].config.maxContentLength, 1024 * 1024);
  } finally {
    Module._load = origLoad;
    if (prevWebhook === undefined) delete process.env.NOTIFICATION_WEBHOOK_URL;
    else process.env.NOTIFICATION_WEBHOOK_URL = prevWebhook;
  }
});
