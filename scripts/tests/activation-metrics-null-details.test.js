const test = require('node:test');
const assert = require('node:assert/strict');
const { ActivationMetrics } = require('../../utils/activation-metrics');

test('markSetupReady handles null details without crashing after persisting setup_completed_at', async () => {
  const settings = new Map();
  const events = [];
  const db = {
    async getSetting(key) { return settings.get(key) || null; },
    async setSetting(key, value) { settings.set(key, value); },
    async executeQuery(_sql, params) { events.push(params); }
  };
  const metrics = new ActivationMetrics(db);

  const completedAt = await metrics.markSetupReady(null);
  assert.equal(typeof completedAt, 'string');
  assert.equal(settings.get('setup_completed_at'), completedAt);
  assert.equal(events.length, 1);
  assert.deepEqual(JSON.parse(events[0][2]), {
    hasText: false,
    hasMedia: false,
    hasFFmpeg: false,
    hasUpload: false
  });
});
