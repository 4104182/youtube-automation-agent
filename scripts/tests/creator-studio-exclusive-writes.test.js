'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('creator-studio-service.js writes uploaded assets and exports with exclusive wx flag', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../utils/creator-studio-service.js'),
    'utf8'
  );

  assert.doesNotMatch(
    src,
    /await fsp\.writeFile\(fullPath,\s*buffer\);/,
    'uploadAsset must use { flag: \'wx\' }'
  );
  assert.doesNotMatch(
    src,
    /await fsp\.writeFile\(fullPath,\s*contentBuf\);/,
    'createExport must use { flag: \'wx\' }'
  );
  assert.match(src, /await fsp\.writeFile\(fullPath,\s*buffer,\s*\{\s*flag:\s*'wx'\s*\}\);/);
  assert.match(src, /await fsp\.writeFile\(fullPath,\s*contentBuf,\s*\{\s*flag:\s*'wx'\s*\}\);/);
});
