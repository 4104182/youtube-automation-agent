const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'googleapis') return { google: {} };
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  if (request === '../utils/channel-learning-engine') return { ChannelLearningEngine: class {} };
  if (request === '../utils/scene-retention-engine') return { normalizeRetentionPoints: () => [] };
  return origLoad.apply(this, arguments);
};

const { AnalyticsOptimizationAgent } = require('../../agents/analytics-optimization-agent');

test('getChannelSnapshot handles string OAuth errors and malformed body.errors without crashing', async () => {
  const agent = new AnalyticsOptimizationAgent({}, {});

  agent.youtube = {
    channels: {
      async list() {
        throw { response: { data: { error: { errors: [null, { reason: 'accessNotConfigured' }], message: 'disabled' } } } };
      }
    }
  };
  const malformed = await agent.getChannelSnapshot({ refresh: true });
  assert.equal(malformed.available, false);
  assert.match(malformed.reason, /not enabled/i);

  agent.youtube = {
    channels: {
      async list() {
        throw { response: { data: { error: 'invalid_grant', error_description: 'Token revoked' } } };
      }
    }
  };
  const revoked = await agent.getChannelSnapshot({ refresh: true });
  assert.equal(revoked.available, false);
  assert.match(revoked.reason, /expired or was revoked/i);
});
