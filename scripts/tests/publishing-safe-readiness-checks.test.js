const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'googleapis') return { google: {} };
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  if (request === '../utils/youtube-metadata-validator') return { assertValidYouTubeMetadata() {} };
  return origLoad.apply(this, arguments);
};

const { PublishingSchedulingAgent } = require('../../agents/publishing-scheduling-agent');

test('publishContent throws READINESS_BLOCKED (409) instead of TypeError when readiness.checks is malformed', async () => {
  const agent = new PublishingSchedulingAgent({
    async getLatestReadinessRun() {
      return { status: 'failed', checks: null };
    }
  }, {});

  await assert.rejects(
    () => agent.publishContent('prod-1'),
    err => err.code === 'READINESS_BLOCKED' && err.status === 409
  );

  agent.db.getLatestReadinessRun = async () => ({
    status: 'failed',
    checks: [null, { id: 'ffmpeg', blocking: true, status: 'failed' }]
  });

  await assert.rejects(
    () => agent.publishContent('prod-1'),
    err => err.code === 'READINESS_BLOCKED' && err.status === 409 && err.message.includes('ffmpeg')
  );
});
