const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => { throw new Error('unused'); };
  return origLoad.apply(this, arguments);
};

const { probeVideoStream } = require('../../examples/render-storyboard');

test('probeVideoStream aborts when ffprobe hangs past timeoutMs', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'probe-timeout-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const fakeProbe = path.join(dir, 'slow-ffprobe.sh');
  await fs.writeFile(fakeProbe, '#!/bin/sh\nsleep 2\necho \'{"streams":[{"codec_type":"video","width":1920,"height":1080}]}\'\n', { mode: 0o755 });

  const start = Date.now();
  await assert.rejects(
    () => probeVideoStream('dummy.mp4', { ffprobePath: fakeProbe, timeoutMs: 100 }),
    /ffprobe.*timed out|ETIMEDOUT|killed/i
  );
  assert.ok(Date.now() - start < 1500, 'should abort promptly on timeout');
});
