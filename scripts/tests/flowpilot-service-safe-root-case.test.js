const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') {
    return () => ({ metadata: async () => ({ format: 'png', pages: 1 }) });
  }
  return originalLoad.apply(this, arguments);
};

const { FlowPilotService } = require('../../utils/flowpilot-service');

(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'fp-safe-root-'));
  const root = path.join(base, 'media');
  const sibling = path.join(base, 'MEDIA');
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(sibling, { recursive: true });
  const outsideRef = path.join(sibling, 'outside.png');
  await fs.writeFile(outsideRef, 'secret');

  try {
    const service = new FlowPilotService({ executeQuery: async () => ({}) }, { dataRoot: root });
    if (process.platform === 'linux') {
      await assert.rejects(
        () => service.referenceFile('r1', 'Ref', { path: outsideRef, sha256: 'deadbeef' }),
        (err) => err && err.status === 400 && /Studio asset/.test(err.message),
        'different-case sibling directory must be rejected on Linux'
      );
    }
    console.log('flowpilot-service-safe-root-case: PASS');
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
})();
