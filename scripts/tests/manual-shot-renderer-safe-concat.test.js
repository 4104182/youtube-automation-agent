'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadRenderer() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'sharp') {
      return () => ({
        async metadata() { return { width: 1280, height: 720 }; },
        resize() { return { raw() { return { async toBuffer() { return Buffer.alloc(1); } }; } }; }
      });
    }
    if (request === './ffmpeg') {
      return {
        getMediaDuration: async () => 1,
        getDecodedAudioDuration: async () => ({ decodedDuration: 1, sampleRate: 48000, sampleCount: 48000 }),
        runFFmpeg: async () => ({ stderr: 'Video: h264 1920x1080 30 fps\nmax_volume: -6.0 dB' })
      };
    }
    if (request === './visual-proof-plan') return { VISUAL_CHECKS: [] };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/manual-shot-renderer');
    delete require.cache[resolved];
    return require('../../utils/manual-shot-renderer');
  } finally {
    Module._load = origLoad;
  }
}

test('ManualShotRenderer writes basename entries in ffconcat without -safe 0', async () => {
  const { ManualShotRenderer } = loadRenderer();
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-msr-'));
  try {
    const narrationPath = path.join(tempRoot, 'narr.wav');
    const imgPath = path.join(tempRoot, 'img.png');
    await fs.writeFile(narrationPath, 'audio-bytes');
    await fs.writeFile(imgPath, 'image-bytes');
    const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
    const narrationSha = sha(Buffer.from('audio-bytes'));
    const imgSha = sha(Buffer.from('image-bytes'));

    let concatContents = null;
    let concatArgs = null;
    const renderer = new ManualShotRenderer(
      {
        async renderMediaTimeline(_clips, chunkPath) {
          await fs.writeFile(chunkPath, 'chunk');
        }
      },
      {
        dataRoot: tempRoot,
        getMediaDuration: async () => 1,
        runFFmpeg: async args => {
          if (args.includes('concat')) {
            concatArgs = args;
            const concatPath = args[args.indexOf('-i') + 1];
            concatContents = await fs.readFile(concatPath, 'utf8');
            const outPath = args[args.length - 1];
            await fs.writeFile(outPath, 'visual');
          } else if (args[args.length - 1]?.endsWith('.mp4')) {
            await fs.writeFile(args[args.length - 1], 'final');
          }
          return { stderr: 'Video: h264 1920x1080 30 fps\nmax_volume: -6.0 dB' };
        }
      }
    );

    await renderer.render({
      productionId: 'prod-1',
      narration: {
        path: narrationPath,
        sha256: narrationSha,
        duration: 1,
        rightsConfirmed: true,
        alignmentVerified: true,
        timingBasis: 'verified_alignment'
      },
      shots: [{
        id: 'shot-1',
        parentSceneId: 'scene-1',
        position: 0,
        duration: 1,
        narrationStart: 0,
        narrationEnd: 1,
        requiresNewImage: true,
        timingConfidence: 'verified',
        approval: { status: 'approved', confirmed: true, assetSha256: imgSha, checks: {} },
        asset: { path: imgPath, sha256: imgSha, width: 1280, height: 720, rightsConfirmed: true }
      }]
    });

    assert.ok(concatContents, 'expected ffconcat file to be written');
    assert.equal(concatContents, "file 'chunk_0.mp4'\n");
    assert.ok(!concatArgs.includes('-safe'), 'must not pass -safe 0 for same-directory chunk basenames');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});
