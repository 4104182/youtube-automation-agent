'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

test('utils/ffmpeg.js bounds checkFFmpeg and ffprobe with timeout and uses probeInput in fallback', () => {
  const source = fs.readFileSync(path.join(ROOT, 'utils/ffmpeg.js'), 'utf8');
  assert.match(source, /const\s+PROBE_TIMEOUT_MS\s*=\s*\d[\d_]*\s*;/, 'Expected PROBE_TIMEOUT_MS constant');
  assert.match(
    source,
    /await\s+execFileAsync\(\s*getFFmpegPath\(\)\s*,\s*\['-version'\]\s*,\s*\{\s*timeout:\s*PROBE_TIMEOUT_MS\s*\}\s*\)/,
    'checkFFmpeg must pass timeout: PROBE_TIMEOUT_MS'
  );
  assert.match(
    source,
    /probeInput\s*\]\s*,\s*\{\s*timeout:\s*PROBE_TIMEOUT_MS\s*\}/,
    'getMediaDuration ffprobe call must pass timeout: PROBE_TIMEOUT_MS'
  );
  assert.match(
    source,
    /runFFmpeg\(\s*\['-i',\s*probeInput\]\s*\)/,
    'getMediaDuration fallback must pass probeInput instead of raw filePath'
  );
});
