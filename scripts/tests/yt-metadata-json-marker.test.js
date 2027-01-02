'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { extractYouTubeJSON } = require('../../utils/youtube-metadata-validator');

test('extractYouTubeJSON returns null when non-whitespace appears between marker and {', () => {
  const html = 'var ytInitialPlayerResponse = null; var unrelated = {"videoDetails":{"videoId":"wrong"}};';
  assert.equal(extractYouTubeJSON(html, 'ytInitialPlayerResponse ='), null);

  const valid = 'var ytInitialPlayerResponse =  \n {"videoDetails":{"videoId":"ok123"}};';
  assert.deepEqual(extractYouTubeJSON(valid, 'ytInitialPlayerResponse ='), { videoDetails: { videoId: 'ok123' } });
});
