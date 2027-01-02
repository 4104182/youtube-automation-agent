'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pcmDuration } = require('../../utils/narration-alignment-service');

test('pcmDuration rejects truncated fmt chunk with domain error instead of RangeError or reading uninitialized bytes', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pcm-test-'));
  try {
    // RIFF header + truncated fmt chunk (declares length 8, followed immediately by data chunk)
    const buf = Buffer.alloc(12 + 8 + 8 + 8 + 16);
    buf.write('RIFF', 0, 'ascii');
    buf.writeUInt32LE(buf.length - 8, 4);
    buf.write('WAVE', 8, 'ascii');
    buf.write('fmt ', 12, 'ascii');
    buf.writeUInt32LE(8, 16); // only 8 bytes, missing blockAlign at offset+20
    // Place deceptive non-zero bytes inside the next chunk header where offset+12 / offset+20 would spill
    buf.writeUInt32LE(16000, 24);
    buf.write('data', 28, 'ascii');
    buf.writeUInt32LE(32000, 32);

    const file = path.join(dir, 'truncated-fmt.wav');
    await fs.writeFile(file, buf);

    await assert.rejects(
      () => pcmDuration(file),
      { message: 'Decoded PCM WAV header unavailable' }
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('pcmDuration computes duration accurately for valid PCM WAV header', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pcm-test-'));
  try {
    const buf = Buffer.alloc(44);
    buf.write('RIFF', 0, 'ascii');
    buf.writeUInt32LE(36 + 32000, 4);
    buf.write('WAVE', 8, 'ascii');
    buf.write('fmt ', 12, 'ascii');
    buf.writeUInt32LE(16, 16); // PCM fmt chunk length
    buf.writeUInt16LE(1, 20);  // audioFormat = PCM
    buf.writeUInt16LE(1, 22);  // channels = 1
    buf.writeUInt32LE(16000, 24); // sampleRate = 16000
    buf.writeUInt32LE(32000, 28); // byteRate = 32000
    buf.writeUInt16LE(2, 32);  // blockAlign = 2
    buf.writeUInt16LE(16, 34); // bitsPerSample = 16
    buf.write('data', 36, 'ascii');
    buf.writeUInt32LE(32000, 40); // 1.0 second of 16kHz mono 16-bit PCM

    const file = path.join(dir, 'valid.wav');
    await fs.writeFile(file, buf);

    assert.equal(await pcmDuration(file), 1);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
