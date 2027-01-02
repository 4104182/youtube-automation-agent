'use strict';
const assert = require('node:assert/strict');

global.window = {};
const FlowDownloadTap = require('../../integrations/flowpilot-local/extension/lib/download-tap');

let failed = false;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed = true;
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

check('read() without nonce when tap is absent returns empty urls', () => {
  assert.deepEqual(FlowDownloadTap.read(), { urls: [] });
});

check('read(undefined) when tap is absent returns empty urls', () => {
  assert.deepEqual(FlowDownloadTap.read(undefined), { urls: [] });
});

check('read("") when tap has empty nonce returns empty urls', () => {
  global.window.__flowpilotDownloadTap = { nonce: '', urls: ['https://example.com/a.png'] };
  assert.deepEqual(FlowDownloadTap.read(''), { urls: [] });
  delete global.window.__flowpilotDownloadTap;
});

check('read(matchingNonce) returns captured urls copy', () => {
  global.window.__flowpilotDownloadTap = { nonce: 'abc123', urls: ['https://example.com/a.png'] };
  assert.deepEqual(FlowDownloadTap.read('abc123'), { urls: ['https://example.com/a.png'] });
  delete global.window.__flowpilotDownloadTap;
});

if (failed) process.exit(1);
