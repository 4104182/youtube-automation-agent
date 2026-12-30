const test = require('node:test');
const assert = require('node:assert/strict');
const { AudienceEngagementService } = require('../../utils/audience-engagement-service');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');
const { parsePublicYouTubeVideo } = require('../../utils/youtube-metadata-validator');

test('literal code fences survive plain and wrapped reply JSON', () => {
  const reply = { text: 'Example ```json {} ```' };
  const json = JSON.stringify(reply);
  for (const body of [json, '```json\n' + json + '\n```']) {
    assert.deepEqual(AudienceEngagementService.prototype.parseAIJsonResponse(body), reply);
  }
});

test('invalid calendar dates cannot reach the Shorts draft write', async () => {
  const writes = [];
  const service = Object.create(ShortsRepurposingService.prototype);
  service.requireClip = async () => ({ status: 'proposed' });
  service.db = { updateShortClip: (_, changes) => writes.push(changes.publishTime) };
  for (const publishTime of ['2025-02-29', '2026-04-31', true, 0, null]) {
    await assert.rejects(service.update('p', 'c', { publishTime }), /invalid/);
  }
  await service.update('p', 'c', { publishTime: '2024-02-29T12:00:00+05:00' });
  assert.deepEqual(writes, ['2024-02-29T07:00:00.000Z']);
});

test('public page metadata rejects impossible dates and non-scalar view counts', () => {
  const read = (publishDate, viewCount) => parsePublicYouTubeVideo('ytInitialPlayerResponse = ' + JSON.stringify({
    videoDetails: { videoId: 'id', viewCount }, playabilityStatus: { status: 'OK' },
    microformat: { playerMicroformatRenderer: { isUnlisted: false, publishDate } }
  }) + ';', 'id');
  assert.equal(read('2025-02-29', '0').publicationStatus, 'unknown');
  assert.equal(read('2024-02-29', '0').publicViews, 0);
  assert.equal(read('2024-02-29', ['42']).publicViews, null);
});
