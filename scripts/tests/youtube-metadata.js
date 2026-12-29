const assert = require('node:assert/strict');
const { assertValidYouTubeMetadata, normalizeTags, parseYouTubeFeed } = require('../../utils/youtube-metadata-validator');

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
  assert.deepEqual(normalizeTags(['x', '山', title, '#Demo', 'demo']), ['山', title, 'Demo']);
  const long = ['a', 'b', 'c', 'd'].map(letter => letter.repeat(100));
  assert.deepEqual(normalizeTags([...long, 'a '.repeat(23), 'short']), [...long, 'short']);
  const channel = 'UCexample';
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
  assert.equal(parseYouTubeFeed(feed(entry('title').repeat(16)), channel).length, 15);
  assert.throws(() => parseYouTubeFeed(feed(entry('title')), 'UCdifferent'), /channel identity/);
  assert.throws(() => parseYouTubeFeed(feed(entry('title').repeat(15) + entry('wrong', 'UCdifferent')), channel),
    /another channel/);

};
