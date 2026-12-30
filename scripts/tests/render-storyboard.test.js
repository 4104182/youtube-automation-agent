// Local fixture tests for render-storyboard video stream and dimension verification.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { runFFmpeg } = require('../../utils/ffmpeg');
const { verifyVideoDimensions } = require('../../examples/render-storyboard');

test('verifyVideoDimensions accepts a 1920x1080 video stream', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'render-demo-ok-'));
  try {
    const file = path.join(dir, 'ok.mp4');
    await runFFmpeg([
      '-y', '-f', 'lavfi', '-i', 'color=c=black:s=1920x1080:d=0.2',
      '-pix_fmt', 'yuv420p', file
    ]);
    const dims = await verifyVideoDimensions(file);
    assert.deepEqual(dims, { width: 1920, height: 1080 });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verifyVideoDimensions rejects wrong output dimensions', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'render-demo-wrong-size-'));
  try {
    const file = path.join(dir, 'wrong-size.mp4');
    await runFFmpeg([
      '-y', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:d=0.2',
      '-pix_fmt', 'yuv420p', file
    ]);
    await assert.rejects(
      () => verifyVideoDimensions(file),
      /Expected 1920x1080 video stream, measured 640x360/
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verifyVideoDimensions rejects media with no video stream', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'render-demo-no-video-'));
  try {
    const file = path.join(dir, 'audio-only.mp4');
    await runFFmpeg([
      '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.2',
      '-c:a', 'aac', file
    ]);
    await assert.rejects(
      () => verifyVideoDimensions(file),
      /Expected a video stream .* none was found/
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verifyVideoDimensions reports an actionable diagnostic when ffprobe is unavailable', async () => {
  await assert.rejects(
    () => verifyVideoDimensions('dummy.mp4', { ffprobePath: 'nonexistent-ffprobe-binary-for-test' }),
    /ffprobe.*not available.*FFPROBE_PATH/i
  );
});
