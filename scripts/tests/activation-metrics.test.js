'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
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

test('real validator skips malformed, blank, simulated and non-mp4 paths before counting a valid uppercase MP4', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'activation-metrics-'));
  const mp4Header = Buffer.from('0000000c6674797069736f6d', 'hex');
  const validPath = path.join(dir, 'final cut.MP4');
  const wrongExtPath = path.join(dir, 'clip.mov');
  const badHeaderPath = path.join(dir, 'invalid.mp4');
  const throwingPath = {
    [Symbol.toPrimitive]() {
      throw new Error('should not coerce path');
    },
    toString() {
      throw new Error('should not stringify path');
    },
    valueOf() {
      throw new Error('should not coerce value');
    }
  };

  try {
    await Promise.all([
      fs.writeFile(validPath, mp4Header),
      fs.writeFile(wrongExtPath, mp4Header),
      fs.writeFile(badHeaderPath, Buffer.from('not-an-mp4-header'))
    ]);

    const rows = [
      { created_at: '2026-01-01T00:00:00.000Z' },
      { created_at: '2026-01-01T01:00:00.000Z', assets: {} },
      { created_at: '2026-01-01T02:00:00.000Z', assets: { finalVideo: {} } },
      { created_at: '2026-01-01T03:00:00.000Z', assets: { finalVideo: { path: null } } },
      { created_at: '2026-01-01T04:00:00.000Z', assets: { finalVideo: { path: '' } } },
      { created_at: '2026-01-01T05:00:00.000Z', assets: { finalVideo: { path: '   \t\n ' } } },
      { created_at: '2026-01-01T06:00:00.000Z', assets: { finalVideo: { path: 123 } } },
      { created_at: '2026-01-01T07:00:00.000Z', assets: { finalVideo: { path: true } } },
      { created_at: '2026-01-01T08:00:00.000Z', assets: { finalVideo: { path: [validPath] } } },
      { created_at: '2026-01-01T09:00:00.000Z', assets: { finalVideo: { path: throwingPath } } },
      { created_at: '2026-01-01T10:00:00.000Z', assets: { finalVideo: { path: ` ${validPath}` } } },
      { created_at: '2026-01-01T11:00:00.000Z', assets: { finalVideo: { path: `${validPath} ` } } },
      { created_at: '2026-01-01T12:00:00.000Z', assets: { finalVideo: { path: validPath, simulated: true } } },
      { created_at: '2026-01-01T13:00:00.000Z', assets: { finalVideo: { path: wrongExtPath, simulated: false } } },
      { created_at: '2026-01-01T14:00:00.000Z', assets: { finalVideo: { path: badHeaderPath, simulated: false } } },
      { created_at: '2026-01-01T15:00:00.000Z', assets: { finalVideo: { path: path.join(dir, 'missing.mp4'), simulated: false } } },
      {
        created_at: '2026-01-02T00:00:00.000Z',
        timeline: { readyForUpload: '2026-01-03T12:00:00.000Z' },
        assets: { finalVideo: { path: validPath, simulated: false } }
      }
    ];

    const metrics = new ActivationMetrics({
      getSetting: () => null,
      listGenerationJobs: () => [],
      getAllRows: () => [],
      getProductionPipeline: () => rows
    });

    const summary = await metrics.getSummary();
    assert.equal(summary.counts.realVideos, 1);
    assert.deepEqual(summary.milestones.firstRealVideo, {
      achieved: true,
      at: '2026-01-03T12:00:00.000Z'
    });
    assert.deepEqual(summary.milestones.secondRealVideo, {
      achieved: false,
      at: null
    });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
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
