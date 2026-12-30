const assert = require('node:assert/strict');
const {
  assertValidYouTubeMetadata,
  normalizeTags,
  parsePublicYouTubeVideo,
  parseYouTubeFeed,
  validateYouTubeMetadata
} = require('../../utils/youtube-metadata-validator');

module.exports = function youtubeMetadataTests() {
  const title = '🎥'.repeat(100);
  const description = 'ی'.repeat(5000);
  const accepted = assertValidYouTubeMetadata({ snippet: { title, description } });
  assert.equal(accepted.value.title, title);
  assert.equal(accepted.value.description, description);
  for (const invalid of [null, { title: title + 'a' }, { title, description: description + 'a' },
    { title: 'a<b' }, { title, description: 'a>b' }]) {
    assert.throws(() => assertValidYouTubeMetadata(invalid), { code: 'INVALID_YOUTUBE_METADATA' });
  }
  const chapters = 'Intro\r\n\r\n00:00 Start\r01:30\tScene two\n02:00 End';
  assert.equal(assertValidYouTubeMetadata({ seo: { title, description: chapters } }).value.description,
    'Intro\n\n00:00 Start\n01:30 Scene two\n02:00 End');

  // Positive cases: direct, snippet, and seo inputs with absent or empty descriptions
  for (const validInput of [
    { title: 'Valid direct title' },
    { title: 'Valid null description', description: null },
    { title: 'Valid empty description', description: '' },
    { snippet: { title: 'Valid snippet title' } },
    { seo: { title: 'Valid seo title', description: undefined } }
  ]) {
    const result = validateYouTubeMetadata(validInput);
    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);
    assert.equal(result.value.description, '');
    assert.ok(result.warnings.some(warning => /description is empty/i.test(warning)));
  }

  // Negative cases: non-string titles and descriptions must be rejected before coercion
  const wrappers = [
    payload => payload,
    payload => ({ snippet: payload }),
    payload => ({ seo: payload })
  ];
  const malformedReport = validateYouTubeMetadata({
    title: { text: 'SecretTitlePayload' },
    description: ['secret-line-1', 'secret-line-2']
  });
  assert.equal(malformedReport.valid, false);
  assert.equal(malformedReport.value.title, '');
  assert.equal(malformedReport.value.description, '');
  assert.ok(malformedReport.errors.some(error => /title/i.test(error)));
  assert.ok(malformedReport.errors.some(error => /description/i.test(error)));
  assert.doesNotMatch(malformedReport.errors.join(' '), /SecretTitlePayload|secret-line-1|secret-line-2|\[object Object\]/);

  for (const wrap of wrappers) {
    for (const badTitle of [{ text: 'Demo' }, ['Demo'], 123, 0, true, false]) {
      const result = validateYouTubeMetadata(wrap({ title: badTitle, description: 'Valid description' }));
      assert.equal(result.valid, false);
      assert.equal(result.value.title, '');
      assert.ok(result.errors.some(error => /title/i.test(error)));
      assert.doesNotMatch(result.errors.join(' '), /Demo|123|true|false|\[object Object\]/);
      assert.throws(() => assertValidYouTubeMetadata(wrap({ title: badTitle, description: 'Valid description' })), {
        code: 'INVALID_YOUTUBE_METADATA'
      });
    }
    for (const badDescription of [{ text: 'SecretDesc' }, ['hello', 'world'], 42, 0, true, false]) {
      const result = validateYouTubeMetadata(wrap({ title: 'Valid title', description: badDescription }));
      assert.equal(result.valid, false);
      assert.equal(result.value.description, '');
      assert.ok(result.errors.some(error => /description/i.test(error)));
      assert.doesNotMatch(result.errors.join(' '), /SecretDesc|hello|world|42|true|false|\[object Object\]/);
      assert.throws(() => assertValidYouTubeMetadata(wrap({ title: 'Valid title', description: badDescription })), {
        code: 'INVALID_YOUTUBE_METADATA'
      });
    }
  }

  assert.deepEqual(normalizeTags(['x', '山', title, '#Demo', 'demo']), ['山', title, 'Demo']);
  // Quotes and Unicode spelling must not hide a duplicate; the first cleaned spelling stays.
  assert.deepEqual(normalizeTags(['"#Travel"', '#Travel', 'Travel', 'Café', 'Cafe\u0301']), ['Travel', 'Café']);
  assert.deepEqual(normalizeTags('"#Travel", #travel, " #TRAVEL "'), ['Travel']);
  assert.deepEqual(normalizeTags(['CAFE\u0301', 'café', 'Cafe', 'Cafè']), ['CAFE\u0301', 'Cafe', 'Cafè']);
  assert.deepEqual(normalizeTags(['C#', 'bad"tag', '"#"', '""']), ['C#', 'badtag']);
  const long = ['a', 'b', 'c', 'd'].map(letter => letter.repeat(100));
  assert.deepEqual(normalizeTags([...long, 'a '.repeat(23), 'short']), [...long, 'short']);
  const channel = 'UCexample';
  const player = JSON.stringify({
    videoDetails: { videoId: 'abcdefghijk', channelId: channel }, playabilityStatus: { status: 'OK' }
  });
  for (const gap of ['', ' ', '  ', '\t', '\n']) {
    const page = 'var ytInitialPlayerResponse' + gap + '=' + gap + player + ';';
    assert.equal(parsePublicYouTubeVideo(page, 'abcdefghijk', channel).identityVerified, true);
    assert.equal(parsePublicYouTubeVideo(page, 'wrong', channel).identityVerified, false);
    assert.equal(parsePublicYouTubeVideo(page, 'abcdefghijk', 'wrong').identityVerified, false);
  }
  assert.equal(parsePublicYouTubeVideo('ytInitialPlayerResponse = {bad}', 'abcdefghijk').identityVerified, false);
  const entry = (value, id = channel) => '<entry><yt:channelId>' + id +
    '</yt:channelId><yt:videoId>abcdefghijk</yt:videoId><title>' + value + '</title></entry>';
  const feed = entries => '<feed><yt:channelId>' + channel + '</yt:channelId>' + entries + '</feed>';
  const cases = [
    ['Show &amp;lt; and &#x1F3AC; &amp; more', 'Show &lt; and 🎬 & more'],
    ['&quot; &apos; &#39; &#65; &#x41; &lt; &gt;', '" \' \' A A < >'],
    ['&amp;#65; &amp;amp; &amp;quot;', '&#65; &amp; &quot;'],
    ['&#0; &#xD800; &#x110000; &#xFFFF; &#1;', '&#0; &#xD800; &#x110000; &#xFFFF; &#1;'],
    ['&unknown; &#xZZ; &#65 &amp', '&unknown; &#xZZ; &#65 &amp'],
    ['&#9;&#10;&#13;&#x20;&#xD7FF;&#xE000;&#xFFFD;&#x10000;&#x10FFFF;',
      '\t\n\r \uD7FF\uE000\uFFFD\u{10000}\u{10FFFF}'],
    ['&lt;script&gt;', '<script>']
  ];
  for (const [input, expected] of cases) {
    assert.equal(parseYouTubeFeed(feed(entry(input)), channel)[0].title, expected);
  }
  for (const tag of ['<title type="text">', "<title  type = 'text' >"]) {
    const typed = entry('A &amp; B &amp;lt;').replace('<title>', tag);
    assert.equal(parseYouTubeFeed(feed(typed), channel)[0].title, 'A & B &lt;');
  }
  const missing = entry('').replace('<title></title>', '');
  assert.equal(parseYouTubeFeed(feed(missing), channel)[0].title, '');
  const html = entry('markup').replace('<title>', '<title type="html">');
  assert.equal(parseYouTubeFeed(feed(html), channel)[0].title, '');
  assert.deepEqual(normalizeTags(['valid', null, false, 5, {}, ['bad']]), ['valid']);
  assert.equal(parseYouTubeFeed(feed(entry('bad').replace('abcdefghijk', '') + entry('valid').repeat(15)), channel).length, 15);
  assert.equal(parseYouTubeFeed(feed(entry('title').repeat(16)), channel).length, 15);
  assert.throws(() => parseYouTubeFeed(feed(entry('title')), 'UCdifferent'), /channel identity/);
  assert.throws(() => parseYouTubeFeed(feed(entry('title').repeat(15) + entry('wrong', 'UCdifferent')), channel),
    /another channel/);

  // Default audio language validation (#66)
  assert.equal(validateYouTubeMetadata({ title: 'Talk', defaultAudioLanguage: '??' }).valid, false);
  assert.equal(validateYouTubeMetadata({ title: 'Talk' }).valid, true);
  assert.equal(validateYouTubeMetadata({ title: 'Talk', defaultAudioLanguage: 'en-US' }).valid, true);
  assert.equal(validateYouTubeMetadata({ title: 'Talk', defaultLanguage: 'en', defaultAudioLanguage: 'es-419' }).valid, true);
};

