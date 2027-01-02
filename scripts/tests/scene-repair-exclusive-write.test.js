'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('utils/scene-repair-service.js writes replacement scene assets exclusively with flag wx', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../utils/scene-repair-service.js'), 'utf8');
  assert.doesNotMatch(
    src,
    /fs\.writeFile\(outputPath,\s*file\.buffer,\s*file\.flowpilot\s*\?/,
    'non-flowpilot replaceAsset writes must also use { flag: \'wx\' }'
  );
  assert.match(src, /fs\.writeFile\(outputPath,\s*file\.buffer,\s*\{\s*flag:\s*'wx'\s*\}\);/);
});
