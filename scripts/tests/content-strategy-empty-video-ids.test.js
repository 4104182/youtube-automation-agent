const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.startsWith('../utils/') || request === 'openai') {
    return {};
  }
  return origLoad.call(this, request, parent, isMain);
};

const { ContentStrategyAgent } = require('../../agents/content-strategy-agent');

async function run() {
  const agent = Object.create(ContentStrategyAgent.prototype);
  agent.logger = { error: () => {}, info: () => {}, warn: () => {} };

  let listCalls = 0;
  agent.credentials = {
    getYouTubeClient: () => ({
      search: {
        list: async () => ({ data: { items: [] } })
      },
      videos: {
        list: async () => {
          listCalls += 1;
          throw new Error('videos.list must not be called with empty id');
        }
      }
    })
  };

  const emptyResult = await agent.getChannelVideos('UC_EMPTY');
  assert.deepEqual(emptyResult, []);
  assert.equal(listCalls, 0, 'videos.list should not be called when search returns no video IDs');

  // Items present but lacking id.videoId
  agent.credentials = {
    getYouTubeClient: () => ({
      search: {
        list: async () => ({ data: { items: [{ id: {} }, {}] } })
      },
      videos: {
        list: async () => {
          listCalls += 1;
          return { data: { items: [] } };
        }
      }
    })
  };
  const missingIdsResult = await agent.getChannelVideos('UC_NO_IDS');
  assert.deepEqual(missingIdsResult, []);
  assert.equal(listCalls, 0, 'videos.list should not be called when no valid videoId exists');

  // Mixed valid and invalid items
  let capturedId = null;
  agent.credentials = {
    getYouTubeClient: () => ({
      search: {
        list: async () => ({
          data: {
            items: [{ id: { videoId: 'vid1' } }, { id: {} }, { id: { videoId: 'vid2' } }]
          }
        })
      },
      videos: {
        list: async ({ id }) => {
          listCalls += 1;
          capturedId = id;
          return { data: { items: [{ id: 'vid1' }, { id: 'vid2' }] } };
        }
      }
    })
  };
  const validResult = await agent.getChannelVideos('UC_VALID');
  assert.equal(listCalls, 1);
  assert.equal(capturedId, 'vid1,vid2');
  assert.equal(validResult.length, 2);

  console.log('content-strategy-empty-video-ids: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
