'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => {};
  if (request === './ffmpeg') return { getMediaDuration: async () => 1, getDecodedAudioDuration: async () => 1, runFFmpeg: async () => {} };
  if (request === './visual-proof-plan') return { VISUAL_CHECKS: [] };
  return origLoad.apply(this, arguments);
};

const { validateTimeline } = require('../../utils/manual-shot-renderer');

test('validateTimeline returns blockers instead of throwing TypeError on null narration', () => {
  const result = validateTimeline([], null);
  assert.equal(result.ok, false);
  assert.equal(result.valid, false);
  assert.ok(result.blockers.length > 0);
});
