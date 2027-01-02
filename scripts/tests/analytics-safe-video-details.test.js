const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'googleapis') return { google: {} };
  if (request.startsWith('../utils/')) {
    return { Logger: class { info() {} warn() {} error() {} }, ChannelLearningEngine: class {}, AITextService: class {} };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { AnalyticsOptimizationAgent } = require('../../agents/analytics-optimization-agent');

async function run() {
  const agent = Object.create(AnalyticsOptimizationAgent.prototype);

  // Missing response.data.items must throw Video not found, not raw TypeError
  agent.youtube = { videos: { list: async () => ({ data: {} }) } };
  await assert.rejects(() => agent.getVideoDetails('vid123'), /Video not found: vid123/);

  // Missing statistics/contentDetails must default cleanly instead of crashing
  agent.youtube = {
    videos: {
      list: async () => ({
        data: { items: [{ snippet: { title: 'Test' } }] }
      })
    }
  };
  const details = await agent.getVideoDetails('vid456');
  assert.equal(details.id, 'vid456');
  assert.equal(details.title, 'Test');
  assert.deepEqual(details.tags, []);
  assert.equal(details.duration, null);
  assert.deepEqual(details.statistics, { viewCount: 0, likeCount: 0, commentCount: 0 });

  console.log('analytics-safe-video-details: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
