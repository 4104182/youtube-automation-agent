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
    const resolved = require.resolve('../../utils/visual-production-service');
    delete require.cache[resolved];
    return require('../../utils/visual-production-service');
  } finally {
    Module._load = origLoad;
  }
}

test('VisualProductionService.intact rejects paths resolving outside dataRoot', async () => {
  const { VisualProductionService } = loadService();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-vp-root-'));
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-vp-out-'));
  try {
    const payload = Buffer.from('secret-bytes');
    const digest = crypto.createHash('sha256').update(payload).digest('hex');
    const outsideFile = path.join(outside, 'secret.bin');
    const insideFile = path.join(root, 'valid.bin');
    const symlinkFile = path.join(root, 'escape.bin');
    await fs.writeFile(outsideFile, payload);
    await fs.writeFile(insideFile, payload);
    await fs.symlink(outsideFile, symlinkFile);

    const service = new VisualProductionService({}, {}, { dataRoot: root });
    assert.equal(await service.intact({ path: insideFile, sha256: digest }), true);
    assert.equal(await service.intact({ path: outsideFile, sha256: digest }), false, 'outside file must be rejected');
    assert.equal(await service.intact({ path: symlinkFile, sha256: digest }), false, 'symlink escaping dataRoot must be rejected');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { recursive: true, force: true });
  }
});
