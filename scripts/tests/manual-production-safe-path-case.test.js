const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => ({});
  if (request === 'chalk') {
    const fn = (s) => String(s);
    return new Proxy(fn, { get: () => fn });
  }
  if (request === 'winston') {
    return {
      createLogger: () => ({ info: () => {}, warn: () => {}, error: () => {}, debug: () => {} }),
      format: { combine: () => {}, timestamp: () => {}, json: () => {}, printf: () => {}, colorize: () => {}, simple: () => {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  return originalLoad.apply(this, arguments);
};

const { ManualProductionService } = require('../../utils/manual-production-service');

(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'mp-safe-path-'));
  const root = path.join(base, 'media');
  const sibling = path.join(base, 'MEDIA');
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(sibling, { recursive: true });
  const insideFile = path.join(root, 'inside.png');
  const outsideFile = path.join(sibling, 'outside.png');
  await fs.writeFile(insideFile, 'ok');
  await fs.writeFile(outsideFile, 'secret');

  try {
    const service = new ManualProductionService({}, { dataRoot: root });
    assert.equal(await service.safePath(insideFile), await fs.realpath(insideFile));
    if (process.platform === 'linux') {
      await assert.rejects(
        () => service.safePath(outsideFile),
        (err) => err && err.status === 403,
        'different-case sibling directory must be rejected on Linux'
      );
    }
    console.log('manual-production-safe-path-case: PASS');
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
})();
