'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('examples/render-storyboard.js sets timeout, maxBuffer, and windowsHide on ffprobe execFileAsync', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../examples/render-storyboard.js'), 'utf8');
  assert.match(
    src,
    /execFileAsync\(ffprobePath,\s*\[[\s\S]*?\],\s*\{\s*timeout:\s*30000,\s*maxBuffer:\s*2\s*\*\s*1024\s*\*\s*1024,\s*windowsHide:\s*true\s*\}\)\);/,
    'ffprobe execFileAsync must specify timeout, maxBuffer, and windowsHide'
  );
});
