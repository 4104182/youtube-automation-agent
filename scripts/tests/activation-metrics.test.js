'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ActivationMetrics } = require('../../utils/activation-metrics');

test('real video milestones follow completion time without reordering the pipeline', async () => {
  const rows = Object.freeze([
    { created_at: '2026-01-02', timeline: { readyForUpload: '2026-01-03' } },
    { created_at: '2026-01-01', timeline: { readyForUpload: '2026-01-04' } },
    { created_at: '2025-01-01', simulated: true },
    { created_at: '2025-01-02', timeline: { readyForUpload: 'invalid' } }
  ]);
  const metrics = new ActivationMetrics({
    getSetting: () => null, listGenerationJobs: () => [], getAllRows: () => [],
    getProductionPipeline: () => rows
  });
  metrics.validRealVideo = async row => !row.simulated;
  const { counts, milestones } = await metrics.getSummary();
  assert.equal(counts.realVideos, 3);
  assert.equal(milestones.firstRealVideo.at, '2026-01-03');
  assert.equal(milestones.secondRealVideo.at, '2026-01-04');
  metrics.db.getProductionPipeline = () => [{ created_at: '2026-01-02' }, rows[3]];
  const fallback = await metrics.getSummary();
  assert.equal(fallback.milestones.firstRealVideo.at, '2026-01-02');
  assert.deepEqual(fallback.milestones.secondRealVideo, { achieved: false, at: null });
});

test('only published rows with a link count toward the first publication', async () => {
  const blanks = [
    { published_at: '2026-01-01', youtube_url: null },
    { published_at: '2026-01-02', youtube_url: '' },
    { published_at: '2026-01-03', youtube_url: '   ' },
    { published_at: '2026-01-04', youtube_url: '\t\n' }
  ];
  const first = { published_at: '2026-01-05', youtube_url: 'https://youtu.be/example0001' };
  const second = { published_at: '2026-01-06', youtube_url: 'https://youtu.be/example0002' };
  const summary = rows => new ActivationMetrics({
    getSetting: () => null,
    listGenerationJobs: () => [],
    getProductionPipeline: () => [],
    getAllRows: sql => sql.includes('publish_schedule') ? Object.freeze(rows) : []
  }).getSummary();

  const empty = await summary(blanks);
  assert.equal(empty.counts.publishedVideos, 0);
  assert.deepEqual(empty.milestones.firstPublish, { achieved: false, at: null });

  const published = await summary([...blanks, first, second]);
  assert.equal(published.counts.publishedVideos, 2);
  assert.deepEqual(published.milestones.firstPublish, { achieved: true, at: first.published_at });
});
