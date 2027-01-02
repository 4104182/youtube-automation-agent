'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'sharp') return () => ({});
    if (request === './ffmpeg') return { getMediaDuration: async () => 1, runFFmpeg: async () => ({ stderr: '' }) };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/manual-production-service');
    delete require.cache[resolved];
    return require('../../utils/manual-production-service');
  } finally {
    Module._load = origLoad;
  }
}

test('ManualProductionService.intact reads the resolved realpath returned by safePath', async () => {
  const { ManualProductionService } = loadService();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-mp-'));
  try {
    const payload = Buffer.from('asset-bytes');
    const digest = crypto.createHash('sha256').update(payload).digest('hex');
    const target = path.join(root, 'real.bin');
    const link = path.join(root, 'link.bin');
    await fs.writeFile(target, payload);
    await fs.symlink(target, link);
    const expectedResolved = await fs.realpath(target);

    const origReadFile = fs.readFile;
    let readArg = null;
    fs.readFile = async (...args) => {
      readArg = args[0];
      return origReadFile.apply(fs, args);
    };
    try {
      const service = new ManualProductionService({}, { dataRoot: root }, { dataRoot: root, alignmentService: {} });
      assert.equal(await service.intact({ path: link, sha256: digest }), true);
      assert.equal(readArg, expectedResolved, 'intact must pass resolved realpath to fs.readFile');
    } finally {
      fs.readFile = origReadFile;
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
