const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') {
    return () => ({ metadata: async () => ({ format: 'png', width: 64, height: 64, pages: 1 }) });
  }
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

const { VisualProductionService } = require('../../utils/visual-production-service');

(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-safe-root-'));
  const root = path.join(base, 'media');
  const sibling = path.join(base, 'MEDIA');
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(sibling, { recursive: true });
  const outsideFile = path.join(sibling, 'outside.png');
  const payload = Buffer.from('fake-png-bytes');
  const digest = crypto.createHash('sha256').update(payload).digest('hex');
  await fs.writeFile(outsideFile, payload);

  const parent = {
    id: 'm1',
    revision: 1,
    status: 'approved',
    approval: { locked: true },
    lineage: { rootId: 'm1' },
    assets: {
      front: { path: outsideFile, sha256: digest, rightsConfirmed: true },
    },
  };
  const child = {
    id: 'm2',
    revision: 2,
    status: 'proposed',
    approval: { locked: false },
    lineage: { rootId: 'm1', parentId: 'm1', parentRevision: 1, parentFrontSha256: digest },
    spec: { name: 'Hero', description: 'Hero' },
    assets: {},
  };

  try {
    const service = new VisualProductionService({}, { dataRoot: root });
    service.master = async (id) => (id === 'm1' ? parent : id === 'm2' ? child : null);
    service.masterSnapshotHash = () => 'snap';
    service.image = async (buf) => ({
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      width: 64,
      height: 64,
      format: 'png',
    });

    const plan = await service.characterFrontPlan('m2');
    if (process.platform === 'linux') {
      assert.equal(plan.ready, false, 'different-case sibling directory must be rejected on Linux');
      assert.equal(plan.source, null);
    }
    console.log('visual-production-safe-root-case: PASS');
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
})();
