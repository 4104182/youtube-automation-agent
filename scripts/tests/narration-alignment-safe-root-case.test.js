const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { NarrationAlignmentService } = require('../../utils/narration-alignment-service');

(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'na-safe-root-'));
  const root = path.join(base, 'media');
  const sibling = path.join(base, 'MEDIA');
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(sibling, { recursive: true });
  const outsideAudio = path.join(sibling, 'outside.wav');
  await fs.writeFile(outsideAudio, 'secret');

  try {
    const service = new NarrationAlignmentService({ dataRoot: root });
    if (process.platform === 'linux') {
      await assert.rejects(
        () => service.align({ audio: { path: outsideAudio, sha256: 'deadbeef' }, text: 'hello world' }),
        (err) => err && err.status === 403,
        'different-case sibling directory must be rejected on Linux'
      );
    }
    console.log('narration-alignment-safe-root-case: PASS');
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
})();
