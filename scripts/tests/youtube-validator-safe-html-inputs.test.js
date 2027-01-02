const test = require('node:test');
const assert = require('node:assert/strict');
const { extractYouTubeJSON, parsePublicYouTubeVideo } = require('../../utils/youtube-metadata-validator');

test('extractYouTubeJSON and parsePublicYouTubeVideo return safe fallbacks on non-string inputs', () => {
  assert.equal(extractYouTubeJSON(null, 'ytInitialPlayerResponse ='), null);
  assert.equal(extractYouTubeJSON('var x = {};', null), null);
  assert.equal(extractYouTubeJSON('var x = {};', ''), null);

  const parsed = parsePublicYouTubeVideo(null, 'abc12345678');
  assert.equal(parsed.videoId, 'abc12345678');
  assert.equal(parsed.identityVerified, false);
  assert.equal(parsed.availability, 'unverified_or_unavailable');
});
