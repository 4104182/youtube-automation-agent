'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './ffmpeg') return { runFFmpeg: async () => ({ stderr: '' }) };
    if (request === './video-providers') return { VideoProviderRegistry: class FakeRegistry {} };
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/media-generation-service');
    delete require.cache[resolved];
    return require('../../utils/media-generation-service');
  } finally {
    Module._load = origLoad;
  }
}

test('MediaGenerationService.isValidVideo checks ftyp header without reading entire file', async () => {
  const { MediaGenerationService } = loadService();
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-mgs-'));
  const validFile = path.join(tempDir, 'valid.mp4');
  const invalidFile = path.join(tempDir, 'invalid.mp4');
  const shortFile = path.join(tempDir, 'short.mp4');
  try {
    const validBuf = Buffer.alloc(1200);
    validBuf.write('ftypisom', 4, 'ascii');
    await fs.writeFile(validFile, validBuf);
    await fs.writeFile(invalidFile, Buffer.alloc(1200));
    const shortBuf = Buffer.alloc(100);
    shortBuf.write('ftypisom', 4, 'ascii');
    await fs.writeFile(shortFile, shortBuf);

    const origReadFile = fs.readFile;
    let readFileCalled = false;
    fs.readFile = async (...args) => {
      readFileCalled = true;
      return origReadFile.apply(fs, args);
    };
    try {
      const service = new MediaGenerationService({});
      assert.equal(await service.isValidVideo(validFile), true);
      assert.equal(await service.isValidVideo(invalidFile), false);
      assert.equal(await service.isValidVideo(shortFile), false);
      assert.equal(readFileCalled, false, 'isValidVideo must not call fs.readFile on full video files');
    } finally {
      fs.readFile = origReadFile;
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
