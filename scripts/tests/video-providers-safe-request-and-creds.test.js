const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'axios') return { get: async () => ({ data: Buffer.alloc(0) }) };
  if (request === 'replicate') return class Replicate {};
  return origLoad.apply(this, arguments);
};

const { VideoProvider, SeedanceProvider } = require('../../utils/video-providers');

test('VideoProvider and SeedanceProvider handle null credentials, null request, and non-numeric duration safely', () => {
  const provider = new SeedanceProvider(null);
  assert.equal(provider.supports(null), true);

  const normalizedNull = provider.normalizeRequest(null);
  assert.equal(normalizedNull.prompt, '');
  assert.equal(normalizedNull.duration, 4);
  assert.deepEqual(normalizedNull.referenceImages, []);

  const normalizedBadDuration = provider.normalizeRequest({ duration: 'not-a-number', referenceImages: 'bad' });
  assert.equal(normalizedBadDuration.duration, 4);
  assert.deepEqual(normalizedBadDuration.referenceImages, []);

  const base = new VideoProvider('test', { capabilities: { minDuration: 4, maxDuration: 10, referenceImages: 0 } });
  assert.equal(base.supports({ referenceImages: 'abc' }), true);
});
