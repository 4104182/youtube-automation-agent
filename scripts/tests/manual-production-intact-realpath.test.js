const assert = require('node:assert/strict');
const crypto = require('node:crypto');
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
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mp-intact-real-'));
  const target = path.join(root, 'target.png');
  const link = path.join(root, 'link.png');
  const payload = Buffer.from('png-bytes');
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
  await fs.writeFile(target, payload);
  await fs.symlink(target, link);

  const realTarget = await fs.realpath(target);
  const readPaths = [];
  const origReadFile = fs.readFile;
  fs.readFile = async (p, ...args) => {
    readPaths.push(p);
    return origReadFile.call(fs, p, ...args);
  };

  try {
    const service = new ManualProductionService({}, { dataRoot: root });
    const ok = await service.intact({ path: link, sha256 });
    assert.equal(ok, true);
    assert.equal(readPaths[0], realTarget, 'intact must read the canonical path returned by safePath');
    console.log('manual-production-intact-realpath: PASS');
  } finally {
    fs.readFile = origReadFile;
    await fs.rm(root, { recursive: true, force: true });
  }
})();
