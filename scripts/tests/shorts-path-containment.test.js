'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs').promises;
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/shorts-repurposing-service');
    delete require.cache[resolved];
    return require('../../utils/shorts-repurposing-service');
  } finally {
    Module._load = origLoad;
  }
}

test('ShortsRepurposingService.render rejects productionId and clipId that escape dataRoot', async () => {
  const { ShortsRepurposingService } = loadService();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-shorts-root-'));
  const sourceVideo = path.join(root, 'source.mp4');
  await fs.writeFile(sourceVideo, 'fake-mp4');
  const dataRoot = path.join(root, 'shorts');

  let ffmpegCalled = false;
  const service = new ShortsRepurposingService({
    getProductionBundle: async id => ({
      id,
      review_status: 'approved',
      assets: { finalVideo: { path: sourceVideo } },
      scenes: [{ id: 's1', scriptText: 'Hello world' }]
    }),
    getShortClip: async id => ({
      id,
      productionId: id === 'clip-ok' ? '../escape' : 'prod-1',
      status: 'proposed',
      layout: 'crop',
      startSeconds: 0,
      duration: 10,
      sourceSceneIds: ['s1']
    }),
    updateShortClip: async (_id, patch) => patch
  }, {
    dataRoot,
    runFFmpeg: async () => { ffmpegCalled = true; }
  });

  try {
    await assert.rejects(
      service.render('../escape', 'clip-ok'),
      error => error.status === 403
    );
    await assert.rejects(
      service.render('prod-1', '../escape'),
      error => error.status === 403
    );
    assert.equal(ffmpegCalled, false);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(path.join(root, '../escape'), { recursive: true, force: true }).catch(() => {});
  }
});
