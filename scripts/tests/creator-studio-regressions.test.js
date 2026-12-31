const assert = require('node:assert/strict');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { Database } = require('../../database/db');
const {
  CreatorStudioService,
  validateCues,
  formatSRT,
  formatVTT
} = require('../../utils/creator-studio-service');

// Solid 4x4 red PNG (RGBA 255,0,0,255)
const RED_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAEklEQVR42mP8z8AARAwMDEwMABnYA/2z4m2wAAAAAElFTkSuQmCC',
  'base64'
);

async function makeIsolatedStudio(label) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), `yaa-reg-${label}-`));
  const db = new Database();
  db.dbPath = path.join(dir, 'studio.db');
  await db.initialize();
  const service = new CreatorStudioService(db, { dataDir: path.join(dir, 'data') });
  return {
    dir,
    db,
    service,
    async cleanup() {
      await db.close().catch(() => {});
      await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  };
}

test('#312 thumbnail ownership stays isolated across projects', async t => {
  const ctx = await makeIsolatedStudio('312');
  t.after(() => ctx.cleanup());

  const thumbA = await ctx.service.saveThumbnailProject({
    productionId: 'prod_a',
    title: 'Cover A',
    preset: 'youtube_16_9',
    state: { bgColor: '#111111', layers: [{ id: 't1', type: 'text', text: 'A' }] }
  });
  assert.equal(thumbA.productionId, 'prod_a');

  await assert.rejects(
    () => ctx.service.saveThumbnailProject({
      id: thumbA.id,
      productionId: 'prod_b',
      baseRevision: thumbA.revision,
      title: 'Hijacked B',
      state: { bgColor: '#222222', layers: [] }
    }),
    err => err.status === 409 && err.code === 'ownership_mismatch'
  );

  const listA = await ctx.service.listThumbnails({ productionId: 'prod_a' });
  const listB = await ctx.service.listThumbnails({ productionId: 'prod_b' });
  assert.equal(listA.length, 1);
  assert.equal(listA[0].title, 'Cover A');
  assert.equal(listB.length, 0);

  await assert.rejects(
    () => ctx.service.exportThumbnailImage(thumbA.id, RED_PNG, 'png', { productionId: 'prod_b' }),
    err => err.status === 409 && err.code === 'ownership_mismatch'
  );
});

test('#313 atomic thumbnail baseRevision enforces conditional updates and concurrent saves', async t => {
  const ctx = await makeIsolatedStudio('313');
  t.after(() => ctx.cleanup());

  const created = await ctx.service.saveThumbnailProject({
    productionId: 'prod_rev',
    title: 'Shared Cover',
    state: { bgColor: '#000000', layers: [] }
  }, { requireBaseRevision: true });
  assert.equal(created.revision, 1);

  await assert.rejects(
    () => ctx.service.saveThumbnailProject({
      id: created.id,
      productionId: 'prod_rev',
      title: 'Missing baseRevision',
      state: { bgColor: '#111111', layers: [] }
    }, { requireBaseRevision: true }),
    err => err.status === 409 && err.code === 'revision_required'
  );

  const updated = await ctx.service.saveThumbnailProject({
    id: created.id,
    productionId: 'prod_rev',
    baseRevision: 1,
    title: 'Editor 1',
    state: { bgColor: '#222222', layers: [] }
  }, { requireBaseRevision: true });
  assert.equal(updated.revision, 2);

  await assert.rejects(
    () => ctx.service.saveThumbnailProject({
      id: created.id,
      productionId: 'prod_rev',
      baseRevision: 1,
      title: 'Stale Editor 2',
      state: { bgColor: '#333333', layers: [] }
    }, { requireBaseRevision: true }),
    err => err.status === 409 && err.code === 'revision_conflict'
  );

  const other = new CreatorStudioService(ctx.db, { dataDir: path.join(ctx.dir, 'data') });
  const results = await Promise.allSettled([
    ctx.service.saveThumbnailProject({ id: created.id, productionId: 'prod_rev', baseRevision: 2, title: 'Race A', state: { layers: [] } }, { requireBaseRevision: true }),
    other.saveThumbnailProject({ id: created.id, productionId: 'prod_rev', baseRevision: 2, title: 'Race B', state: { layers: [] } }, { requireBaseRevision: true })
  ]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.find(r => r.status === 'rejected').reason.status, 409);
});

test('#314 thumbnail rejects inline data URLs and protects linked local asset references', async t => {
  const ctx = await makeIsolatedStudio('314');
  t.after(() => ctx.cleanup());

  await assert.rejects(
    () => ctx.service.saveThumbnailProject({
      productionId: 'prod_img',
      title: 'Inline Blob',
      state: { layers: [{ id: 'i1', type: 'image', src: 'data:image/png;base64,abc123' }] }
    }),
    err => err.status === 400 && err.code === 'inline_image_rejected'
  );

  const asset = await ctx.service.uploadAsset(RED_PNG, { kind: 'image', fileName: 'red.png' });
  assert.deepEqual(asset.linkedProductions, []);

  const thumb = await ctx.service.saveThumbnailProject({
    productionId: 'prod_img',
    title: 'Linked Asset Cover',
    state: {
      bgColor: '#000000',
      layers: [{ id: 'i1', type: 'image', assetId: asset.id, src: asset.url, x: 0, y: 0, w: 200, h: 200 }]
    }
  });
  assert.equal(thumb.state.layers[0].assetId, asset.id);

  await assert.rejects(
    () => ctx.service.deleteAsset(asset.id),
    err => err.status === 409
  );

  const exp = await ctx.service.exportThumbnailImage(thumb.id, RED_PNG, 'png', { productionId: 'prod_img' });
  assert.ok(exp.linkedProductions.includes('prod_img'));
});

test('#317 subtitle validation blocks invalid timestamps while keeping warnings separate', async t => {
  const ctx = await makeIsolatedStudio('317');
  t.after(() => ctx.cleanup());

  const badCases = [
    { label: 'reversed', cues: [{ id: 'c1', start: 3, end: 1, text: 'Backwards' }] },
    { label: 'equal', cues: [{ id: 'c1', start: 2, end: 2, text: 'Zero length' }] },
    { label: 'negative', cues: [{ id: 'c1', start: -1, end: 2, text: 'Negative' }] },
    { label: 'NaN', cues: [{ id: 'c1', start: Number.NaN, end: 2, text: 'Not a number' }] },
    { label: 'Infinity', cues: [{ id: 'c1', start: 0, end: Number.POSITIVE_INFINITY, text: 'Infinite' }] },
    { label: 'collapsed-ms', cues: [{ id: 'c1', start: 1.0001, end: 1.0004, text: 'Same ms' }] }
  ];

  for (const tc of badCases) {
    const issues = validateCues(tc.cues);
    assert.ok(issues.some(i => i.severity === 'error' && i.type === 'invalid_timestamp'), `${tc.label}: missing error`);
    assert.throws(() => formatSRT(tc.cues), err => err.status === 400 && /Cue 1/.test(err.message), `${tc.label}: SRT`);
    assert.throws(() => formatVTT(tc.cues), err => err.status === 400 && /Cue 1/.test(err.message), `${tc.label}: VTT`);
    await assert.rejects(() => ctx.service.saveSubtitles('prod_317', { cues: tc.cues }), err => err.status === 400, `${tc.label}: save`);
  }

  // Nonblocking warnings stay separate and still export
  const warnCues = [
    { id: 'w1', start: 0, end: 1, text: 'This cue is far too fast to read comfortably in one second' },
    { id: 'w2', start: 0.5, end: 2, text: 'Overlaps' }
  ];
  const warnIssues = validateCues(warnCues);
  assert.equal(warnIssues.filter(i => i.severity === 'error').length, 0);
  assert.ok(warnIssues.some(i => i.severity === 'warning' && i.type === 'high_cps'));
  assert.ok(warnIssues.some(i => i.severity === 'warning' && i.type === 'overlap'));
  assert.match(formatSRT(warnCues), /00:00:00,000 --> 00:00:01,000/);
  await ctx.service.saveSubtitles('prod_317', { cues: warnCues });
  const exp = await ctx.service.createExport({ exportKind: 'subtitles_srt', productionId: 'prod_317' });
  assert.equal(exp.status, 'completed');
  assert.equal(exp.verification.errors, 0);
  assert.ok(exp.verification.warnings >= 1);
});

test('#318 metadata_json export distinguishes missing, invalid, lookup error, and valid records', async t => {
  const ctx = await makeIsolatedStudio('318');
  t.after(() => ctx.cleanup());

  await assert.rejects(
    () => ctx.service.createExport({ exportKind: 'metadata_json', productionId: 'does_not_exist' }),
    err => err.status === 404 && err.code === 'production_not_found'
  );
  await assert.rejects(
    () => ctx.service.createExport({ exportKind: 'metadata_json', metadata: null }),
    err => err.status === 400 && err.code === 'metadata_missing'
  );
  await assert.rejects(
    () => ctx.service.createExport({ exportKind: 'metadata_json', metadata: {} }),
    err => err.status === 400 && err.code === 'metadata_missing'
  );
  await assert.rejects(
    () => ctx.service.createExport({ exportKind: 'metadata_json', metadata: [] }),
    err => err.status === 400 && err.code === 'metadata_missing'
  );

  // Explicit valid metadata succeeds
  const explicit = await ctx.service.createExport({ exportKind: 'metadata_json', metadata: { title: 'Valid explicit' } });
  assert.equal(explicit.status, 'completed');
  assert.equal(explicit.verification.verified, true);

  // DB lookup error propagates (never swallowed into null)
  const origGetRow = ctx.db.getRow.bind(ctx.db);
  ctx.db.getRow = async () => { throw new Error('disk failure'); };
  await assert.rejects(
    () => ctx.service.createExport({ exportKind: 'metadata_json', productionId: 'any_prod' }),
    err => err.status === 500 && err.code === 'metadata_lookup_failed'
  );
  ctx.db.getRow = origGetRow;
});

test('#319 storyboard_json and shotlist_tsv reject empty scenes and propagate lookup errors', async t => {
  const ctx = await makeIsolatedStudio('319');
  t.after(() => ctx.cleanup());

  for (const kind of ['storyboard_json', 'shotlist_tsv']) {
    await assert.rejects(
      () => ctx.service.createExport({ exportKind: kind, scenes: [] }),
      err => err.status === 400
    );
    await assert.rejects(
      () => ctx.service.createExport({ exportKind: kind, productionId: 'no_scenes_here' }),
      err => err.status === 400
    );
  }

  const origGetAll = ctx.db.getAllRows.bind(ctx.db);
  ctx.db.getAllRows = async () => { throw new Error('sqlite busy'); };
  for (const kind of ['storyboard_json', 'shotlist_tsv']) {
    await assert.rejects(
      () => ctx.service.createExport({ exportKind: kind, productionId: 'broken_prod' }),
      err => err.status === 500 && err.code === 'scenes_lookup_failed'
    );
  }
  ctx.db.getAllRows = origGetAll;
});

test('#320 intentionally blank thumbnail persists blank state without starter art', async t => {
  const ctx = await makeIsolatedStudio('320');
  t.after(() => ctx.cleanup());

  const saved = await ctx.service.saveThumbnailProject({
    productionId: 'prod_blank',
    title: 'Blank Cover',
    state: { bgColor: '#13141A', layers: [], blank: true }
  });
  assert.equal(saved.state.blank, true);
  assert.deepEqual(saved.state.layers, []);

  const list = await ctx.service.listThumbnails({ productionId: 'prod_blank' });
  assert.equal(list.length, 1);
  assert.equal(list[0].state.blank, true);
  assert.deepEqual(list[0].state.layers, []);
});
