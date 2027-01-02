'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('utils/ai-video-generator.js enforces HTTPS, disables redirects, sets timeouts/limits, and handles stream errors', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../utils/ai-video-generator.js'), 'utf8');

  const maxRedirectMatches = src.match(/maxRedirects:\s*0/g) || [];
  assert.equal(maxRedirectMatches.length, 3, 'all 3 axios streaming calls must set maxRedirects: 0');

  const timeoutMatches = src.match(/timeout:\s*\d+/g) || [];
  assert.ok(timeoutMatches.length >= 3, 'all 3 axios streaming calls must set timeout');

  const maxContentMatches = src.match(/maxContentLength:\s*\d+\s*\*\s*1024\s*\*\s*1024/g) || [];
  assert.equal(maxContentMatches.length, 3, 'all 3 axios streaming calls must bound maxContentLength');

  const streamErrorMatches = src.match(/response\.data\.on\('error',/g) || [];
  assert.equal(streamErrorMatches.length, 3, 'all 3 axios streaming downloads must handle response.data errors');

  const httpsChecks = src.match(/parsed\.protocol !== 'https:'/g) || [];
  assert.equal(httpsChecks.length, 2, 'downloadImage and downloadVideo must enforce https:');
});
