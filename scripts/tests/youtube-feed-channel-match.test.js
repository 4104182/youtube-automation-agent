const assert = require('node:assert/strict');
const { parseYouTubeFeed } = require('../../utils/youtube-metadata-validator');

// Non-string xml must throw controlled error, not raw TypeError
assert.throws(
  () => parseYouTubeFeed(null, 'UC1234567890'),
  /Public feed channel identity did not match/
);

// Feed and entry without UC prefix must match UC-prefixed channelId consistently
const shortId = '1234567890123456789012';
const ucId = `UC${shortId}`;
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed>
  <yt:channelId>${shortId}</yt:channelId>
  <entry>
    <yt:channelId>${shortId}</yt:channelId>
    <yt:videoId>dQw4w9WgXcQ</yt:videoId>
    <title>Test Video</title>
    <published>2027-01-01T00:00:00+00:00</published>
  </entry>
</feed>`;

const items = parseYouTubeFeed(xml, ucId);
assert.equal(items.length, 1);
assert.equal(items[0].videoId, 'dQw4w9WgXcQ');
assert.equal(items[0].title, 'Test Video');

// Foreign entry channel must still be rejected
const foreignXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed>
  <yt:channelId>${ucId}</yt:channelId>
  <entry>
    <yt:channelId>UCOTHERCHANNEL000000000</yt:channelId>
    <yt:videoId>dQw4w9WgXcQ</yt:videoId>
    <title>Wrong Channel</title>
  </entry>
</feed>`;
assert.throws(
  () => parseYouTubeFeed(foreignXml, ucId),
  /A public feed entry belongs to another channel/
);

console.log('youtube-feed-channel-match: PASS');
