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
