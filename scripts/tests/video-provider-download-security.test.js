'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

function loadProvidersWithAxiosStub(axiosImpl) {
  const origLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'axios') return axiosImpl;
    if (request === 'replicate') return class MockReplicate {};
    return origLoad.call(this, request, parent, isMain);
  };
  try {
    const modPath = path.resolve(__dirname, '../../utils/video-providers.js');
    delete require.cache[modPath];
    return require(modPath);
  } finally {
    Module._load = origLoad;
  }
}

test('VideoProvider.downloadResult rejects non-HTTPS URLs and enforces maxRedirects: 0 and size caps', async () => {
  const calls = [];
  const { VideoProvider } = loadProvidersWithAxiosStub({
    get: async (url, opts) => {
      calls.push({ url, opts });
      return { data: Buffer.from('ok') };
    }
  });

  const provider = new VideoProvider('test-provider');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-vp-'));
  try {
    const out = path.join(dir, 'clip.mp4');

    await assert.rejects(
      () => provider.downloadResult({ outputUrl: 'http://example.com/v.mp4' }, out),
      /HTTPS/i
    );
    await assert.rejects(
      () => provider.downloadResult({ outputUrl: 'file:///etc/passwd' }, out),
      /HTTPS/i
    );
    assert.equal(calls.length, 0);

    await provider.downloadResult({ outputUrl: 'https://cdn.example.com/v.mp4' }, out);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].opts.maxRedirects, 0);
    assert.ok(Number.isSafeInteger(calls[0].opts.maxContentLength) && calls[0].opts.maxContentLength > 0);
    assert.ok(Number.isSafeInteger(calls[0].opts.maxBodyLength) && calls[0].opts.maxBodyLength > 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
