/* global structuredClone */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = fs.promises;
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const { Database } = require('../../database/db');
const {
  CreatorStudioService,
  countWords,
  estimateDurationSec,
  detectBinaryMime,
  formatTimestamp,
  parseSubtitles,
  validateCues,
  formatSRT,
  formatVTT,
  formatShotListTSV
} = require('../../utils/creator-studio-service');
const { getFFmpegPath, getFFprobePath, checkFFmpeg } = require('../../utils/ffmpeg');
const { Logger } = require('../../utils/logger');

const execFileAsync = promisify(execFile);

async function makeIsolatedStudio(label) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), `yaa-p4-${label}-`));
  const dbPath = path.join(dir, 'studio.db');
  const db = new Database();
  db.dbPath = dbPath;
  await db.initialize();
  const service = new CreatorStudioService(db, { dataDir: path.join(dir, 'data') });
  return { dir, db, service, async cleanup() { await db.close().catch(() => {}); await fsp.rm(dir, { recursive: true, force: true }).catch(() => {}); } };
}

// 1×1 valid PNG bytes
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex'
);

test('Phase 4 additive DB migration is idempotent and preserves existing data', async () => {
  const ctx = await makeIsolatedStudio('migration');
  try {
    await ctx.db.executeQuery('INSERT INTO scripts (id, title, main_content) VALUES (?, ?, ?)', ['s_keep', 'Existing Video', 'Body text']);
    await ctx.db.executeQuery('INSERT INTO productions (id, script_id, status, created_at) VALUES (?, ?, ?, ?)', ['p_keep', 's_keep', 'draft', new Date().toISOString()]);
    await ctx.db.ensureCreatorStudioTables();
    await ctx.db.ensureCreatorStudioTables();
    const projects = await ctx.service.listProjects();
    assert.equal(projects.length, 1);
    assert.equal(projects[0].title, 'Existing Video');
    const tables = (await ctx.db.getAllRows("SELECT name FROM sqlite_master WHERE type='table'")).map(r => r.name);
    for (const expected of ['creator_script_revisions', 'creator_thumbnail_projects', 'creator_assets', 'creator_subtitle_docs', 'creator_exports', 'creator_autosave_drafts']) {
      assert.ok(tables.includes(expected), `Missing table ${expected}`);
    }
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Script Studio preserves Unicode/multilingual text, prevents stale overwrites, and restores reversibly', async () => {
  const ctx = await makeIsolatedStudio('scripts');
  try {
    const unicodeBody = 'English opening.\n\nاردو متن: قدیم معاشروں کی منصوبہ بندی۔\n\nالعربية: حفظ السجلات.\n\n日本語テスト：季節ごとの記録。';
    const r1 = await ctx.service.saveScriptRevision('prod_u1', { title: 'Multilingual', body: unicodeBody, language: 'ur', direction: 'auto', paceWpm: 130, isDraft: false, isApproved: true });
    assert.equal(r1.revision, 1);
    assert.equal(r1.isApproved, true);
    assert.equal(r1.body, unicodeBody.normalize('NFC'));
    assert.ok(r1.wordCount >= 12);
    assert.ok(r1.estDurationSec > 0);

    // Stale baseRevision must return 409 conflict
    await assert.rejects(
      () => ctx.service.saveScriptRevision('prod_u1', { body: 'Stale overwrite', baseRevision: 0 }),
      err => err.status === 409
    );

    // Editing after approved creates new draft revision without mutating rev 1
    const r2 = await ctx.service.saveScriptRevision('prod_u1', { body: 'Updated draft text', baseRevision: 1, isDraft: true });
    assert.equal(r2.revision, 2);
    assert.equal(r2.isDraft, true);

    const restored = await ctx.service.restoreScriptRevision('prod_u1', 1);
    assert.equal(restored.revision, 3);
    assert.equal(restored.body, unicodeBody.normalize('NFC'));
    assert.match(restored.authorNote, /Restored from revision 1/);

    const list = await ctx.service.getScripts('prod_u1');
    assert.equal(list.approvedRevision, 1);
    assert.equal(list.revisions.length, 3);
  } finally {
    await ctx.cleanup();
  }
});

test('Asset search treats LIKE metacharacters literally in names, original names and tags', async () => {
  const ctx = await makeIsolatedStudio('asset-search');
  try {
    const upload = fileName => ctx.service.uploadAsset(TINY_PNG, { kind: 'image', fileName });
    const plain = await upload('take1.png');
    const underscored = await upload('take_1.png');
    const percent = await upload('50%.png');
    // Upload sanitizes filenames, so use the editable name for the literal percent sign.
    await ctx.service.updateAsset(percent.id, { name: '50%.png' });
    await ctx.service.updateAsset(underscored.id, { name: 'alternate' });
    await ctx.service.updateAsset(plain.id, { tags: ['Scene!_A'] });

    async function matches(search, expected) {
      const { total, items } = await ctx.service.listAssets({ search });
      assert.equal(total, expected.length, search);
      assert.deepEqual(items.map(item => item.id).sort(), expected.map(asset => asset.id).sort(), search);
    }
    await matches('take_', [underscored]);
    await matches('%', [percent]);
    await matches('!_', [plain]);
    await matches('!', [plain]);
    await matches('CEN', [plain]);
    await matches('AkE', [plain, underscored]);
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Asset Library validates magic bytes, confines paths, detects duplicates, and protects linked assets', async () => {
  const ctx = await makeIsolatedStudio('assets');
  try {
    // Reject disguised executable / invalid bytes
    await assert.rejects(
      () => ctx.service.uploadAsset(Buffer.from('MZfakebinarydata123456'), { kind: 'image', fileName: 'bad.png' }),
      err => err.status === 415
    );
    // Reject path traversal
    assert.throws(() => ctx.service.safePath('../../etc/passwd'), err => err.status === 403);

    const a1 = await ctx.service.uploadAsset(TINY_PNG, { kind: 'image', fileName: 'frame1.png', productionId: 'prod_active' });
    const a2 = await ctx.service.uploadAsset(TINY_PNG, { kind: 'image', fileName: 'frame2_dup.png' });
    assert.equal(a2.duplicateOf.id, a1.id);

    // Active project delete protection
    await assert.rejects(() => ctx.service.deleteAsset(a1.id), err => err.status === 409);
    // Unlinked duplicate deletes cleanly
    const del = await ctx.service.deleteAsset(a2.id);
    assert.equal(del.deleted, true);

    // Explicit cross-project reuse
    const reused = await ctx.service.reuseAssetInProject(a1.id, 'prod_second');
    assert.deepEqual(reused.linkedProductions, ['prod_active', 'prod_second']);
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Thumbnail Studio stores editable projects separately from exported images', async () => {
  const ctx = await makeIsolatedStudio('thumbs');
  try {
    const saved = await ctx.service.saveThumbnailProject({
      title: 'Test Cover',
      preset: 'youtube_16_9',
      state: { bgColor: '#13141A', layers: [{ id: 't1', type: 'text', text: 'HELLO' }] }
    });
    assert.equal(saved.revision, 1);
    const updated = await ctx.service.saveThumbnailProject({ id: saved.id, baseRevision: saved.revision, title: 'Test Cover v2', preset: 'square_1_1', state: { bgColor: '#000000', layers: [] } });
    assert.equal(updated.revision, 2);
    assert.equal(updated.width, 1080);

    const exp = await ctx.service.exportThumbnailImage(saved.id, TINY_PNG, 'png');
    assert.equal(exp.mimeType, 'image/png');
    const list = await ctx.service.listThumbnails();
    assert.equal(list[0].exportedAssetId, exp.id);
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Subtitle Editor handles Unicode SRT/VTT, overlaps, CPS, and style separation', async () => {
  const ctx = await makeIsolatedStudio('subs');
  try {
    const raw = `1\n00:00:00,000 --> 00:00:03,000\nHello world\n\n2\n00:00:02,500 --> 00:00:05,000\nاردو ذیلی عنوان`;
    const cues = parseSubtitles(raw);
    assert.equal(cues.length, 2);
    const issues = validateCues(cues);
    assert.ok(issues.some(i => i.type === 'overlap'));

    const srt = formatSRT(cues);
    assert.ok(!srt.includes('STYLE'), 'Plain SRT must not claim VTT styling');
    const vtt = formatVTT(cues, { fontSize: 32, textColor: '#FFFFFF', backgroundColor: '#000000', position: 'bottom', align: 'center' });
    assert.ok(vtt.startsWith('WEBVTT') && vtt.includes('STYLE'));

    const saved = await ctx.service.saveSubtitles('prod_s1', { cues, style: { fontSize: 30, textColor: '#FFFFFF', backgroundColor: '#000000' }, language: 'ur' });
    assert.equal(saved.revision, 1);
    assert.equal(saved.cues.length, 2);

    const tsv = formatShotListTSV([{ id: 's1', label: 'Intro\tshot', duration: 4.5, spokenText: 'Line\none', prompt: 'Clean desk' }]);
    assert.ok(tsv.includes('Intro shot') && tsv.includes('Line one'));
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Autosave drafts detect concurrent edit conflicts and retain latest bounded entries', async () => {
  const ctx = await makeIsolatedStudio('drafts');
  try {
    const d1 = await ctx.service.saveDraft('script_p1', { payload: { body: 'v1' }, expectedRevision: 0 });
    assert.equal(d1.revision, 1);
    await assert.rejects(
      () => ctx.service.saveDraft('script_p1', { payload: { body: 'stale' }, expectedRevision: 0 }),
      err => err.status === 409
    );
    const d2 = await ctx.service.saveDraft('script_p1', { payload: { body: 'v2' }, expectedRevision: 1 });
    assert.equal(d2.revision, 2);
    const fetched = await ctx.service.getDraft('script_p1');
    assert.equal(fetched.payload.body, 'v2');
  } finally {
    await ctx.cleanup();
  }
});

test('Phase 4 Logger redacts JSON tokens, GitHub PATs, and query secrets', () => {
  const logger = new Logger('Phase4RedactionTest');
  const out = logger.formatConsoleMessage('INFO', 'token={"access_token":"abc123456"} gh=ghp_1234567890abcdefghij key=AIzaSyA12345678901234567890', s => s);
  assert.ok(!out.includes('abc123456'));
  assert.ok(!out.includes('ghp_1234567890abcdefghij'));
  assert.ok(!out.includes('AIzaSyA12345678901234567890'));
  assert.ok(out.includes('[REDACTED]'));
});

test('Phase 4 Real end-to-end offline video workflow produces verified MP4, audio waveform, and exports', async () => {
  const hasFFmpeg = await checkFFmpeg();
  assert.ok(hasFFmpeg, 'FFmpeg should be available locally');
  const ctx = await makeIsolatedStudio('e2e-video');
  const artifactsDir = path.resolve('temp/phase4-artifacts');
  await fsp.mkdir(artifactsDir, { recursive: true });
  const sampleMp4 = path.join(artifactsDir, 'sample-offline-e2e.mp4');
  try {
    // 1. Create isolated production, scenes, script & subtitles
    const nowIso = new Date().toISOString();
    await ctx.db.executeQuery('INSERT INTO scripts (id, title, main_content) VALUES (?, ?, ?)', ['e2e_script_1', 'Offline E2E Sample', 'Opening frame checks the local studio pipeline.']);
    await ctx.db.executeQuery('INSERT INTO productions (id, script_id, status, created_at) VALUES (?, ?, ?, ?)', ['e2e_prod_1', 'e2e_script_1', 'draft', nowIso]);
    await ctx.db.executeQuery(
      'INSERT INTO production_scenes (id, production_id, position, label, script_text, prompt, duration, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ['e2e_scene_1', 'e2e_prod_1', 1, 'Intro', 'Opening frame checks the local studio pipeline.', 'Clean studio frame', 2, 'ready', nowIso, nowIso]
    );
    await ctx.db.executeQuery(
      'INSERT INTO production_scenes (id, production_id, position, label, script_text, prompt, duration, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ['e2e_scene_2', 'e2e_prod_1', 2, 'Verify', 'Second scene verifies audio duration and subtitle export.', 'Waveform view', 2, 'ready', nowIso, nowIso]
    );
    const scriptText = 'Opening frame checks the local studio pipeline.\n\nSecond scene verifies audio duration and subtitle export.';
    await ctx.service.saveScriptRevision('e2e_prod_1', { title: 'Offline E2E Sample', body: scriptText, paceWpm: 140, isDraft: true });
    await ctx.service.saveSubtitles('e2e_prod_1', {
      cues: [
        { start: 0, end: 2, text: 'Opening frame checks local studio pipeline.' },
        { start: 2, end: 4, text: 'Second scene verifies audio and subtitles.' }
      ],
      style: { fontSize: 28, textColor: '#FFFFFF', backgroundColor: '#000000' }
    });

    // 2. Synthesize 4s 1280x720 video + 440Hz mono audio completely offline with FFmpeg
    const audioPath = path.join(ctx.dir, 'narration.wav');
    await execFileAsync(getFFmpegPath(), [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-ar', '16000', '-ac', '1', audioPath
    ]);
    await execFileAsync(getFFmpegPath(), [
      '-y',
      '-f', 'lavfi', '-i', 'color=c=#13141A:s=1280x720:d=4:r=25',
      '-i', audioPath,
      '-vf', 'drawbox=x=80:y=80:w=1120:h=560:color=#6E56CF@0.8:t=4',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', sampleMp4
    ]);

    // 3. Upload audio asset & verify real PCM waveform decoding
    const audioAsset = await ctx.service.uploadAsset(await fsp.readFile(audioPath), { kind: 'voiceover', fileName: 'narration.wav', productionId: 'e2e_prod_1' });
    const wf = await ctx.service.computeWaveform(audioAsset.id, 60);
    assert.equal(wf.source, 'decoded_pcm_ffmpeg');
    assert.equal(wf.peaks.length, 60);
    assert.ok(wf.peaks.some(p => p > 0.1));

    // 4. Probe real MP4 streams, duration, dimensions
    const probe = await ctx.service.probeMediaFile(sampleMp4);
    assert.equal(probe.verified, true);
    assert.equal(probe.width, 1280);
    assert.equal(probe.height, 720);
    assert.ok(probe.durationSec >= 3.8 && probe.durationSec <= 4.3, `Unexpected duration ${probe.durationSec}`);
    assert.ok(probe.streams.some(s => s.type === 'video'));
    assert.ok(probe.streams.some(s => s.type === 'audio'));

    // 5. Verify actual decoded frame extraction
    const framePath = path.join(ctx.dir, 'frame_check.png');
    await execFileAsync(getFFmpegPath(), ['-y', '-ss', '1', '-i', sampleMp4, '-frames:v', '1', framePath]);
    const frameStat = await fsp.stat(framePath);
    assert.ok(frameStat.size > 1000, 'Decoded frame PNG should be non-empty');

    // 6. Export TXT, SRT, VTT, JSON, TSV, Metadata and verify non-empty
    for (const kind of ['script_txt', 'subtitles_srt', 'subtitles_vtt', 'storyboard_json', 'shotlist_tsv', 'metadata_json']) {
      const exp = await ctx.service.createExport({ exportKind: kind, productionId: 'e2e_prod_1', preset: 'youtube_landscape_720p' });
      assert.equal(exp.status, 'completed');
      assert.ok(exp.sizeBytes > 0);
    }

    // 7. Also verify word count / duration helpers directly
    assert.equal(countWords('one two three'), 3);
    assert.equal(estimateDurationSec(150, 150), 60);
    assert.equal(detectBinaryMime(TINY_PNG, 'x.png').mime, 'image/png');
    assert.ok(getFFprobePath().length > 0);
  } finally {
    await ctx.cleanup();
  }
});

test('shot list keeps Unicode separators inside the seven columns', () => {
  const scenes = [{ id: 's1', label: 'One\u2028two', spokenText: 'آج\u2029بارش', prompt: 'A\r\nB\tC' }];
  const original = structuredClone(scenes);
  const rows = formatShotListTSV(scenes).trimEnd().split(/\r\n|[\r\n\u2028\u2029]/);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].split('\t').length, 7);
  assert.deepEqual(rows[1].split('\t'), ['1', 's1', 'One two', '0.00', 'آج بارش', 'A B C', 'pending']);
  assert.deepEqual(scenes, original);
});

test('WebVTT omits invalid font sizes and empty style blocks', () => {
  const cues = [{ start: 0, end: 1, text: 'Example' }];
  for (const fontSize of ['large', Infinity, NaN, '', null, {}, true]) {
    assert.equal(formatVTT(cues, { fontSize }), formatVTT(cues));
  }
  const color = formatVTT(cues, { fontSize: 'large', textColor: '#112233' });
  assert.match(color, /color: #112233/);
  assert.doesNotMatch(color, /font-size/);
  assert.match(formatVTT(cues, { fontSize: 1 }), /font-size: 12px/);
  assert.match(formatVTT(cues, { fontSize: '90' }), /font-size: 72px/);
  assert.equal(formatSRT(cues), '1\n00:00:00,000 --> 00:00:01,000\nExample\n');
});

test('subtitle exports require positive cue intervals and allow reading speed warnings', async t => {
  const ctx = await makeIsolatedStudio('export-times');
  t.after(() => ctx.cleanup());
  // Keep input order different from timestamp order so the error identifies the cue in the editor.
  const first = { start: 5, end: 6, text: 'Later' };
  const kinds = ['subtitles_srt', 'subtitles_vtt'];
  for (const exportKind of kinds) {
    for (const end of [1, 2, 2.0004]) {
      const cues = [first, { start: 2, end, text: 'Earlier' }];
      await assert.rejects(ctx.service.createExport({ exportKind, cues }),
        { status: 400, message: /Cue 2.*end.*after.*start/i });
    }
  }
  for (const start of [null, '', -0.0001, 'bad']) {
    const cues = [{ start, end: 1, text: 'Missing or invalid start' }];
    await assert.rejects(ctx.service.createExport({ exportKind: 'subtitles_srt', cues }), { status: 400, message: /Cue 1/i });
  }
  const legacy = [{ start: 3, end: 3, text: 'Saved cue' }];
  await assert.rejects(ctx.service.saveSubtitles('saved', { cues: legacy }), { status: 400 });
  // Simulate a pre-validation document that still exists in an upgraded database.
  await ctx.service.saveSubtitles('saved', { cues: [{ ...legacy[0], end: 4 }] });
  await ctx.db.executeQuery('UPDATE creator_subtitle_docs SET cues_json = ? WHERE production_id = ?', [JSON.stringify(legacy), 'saved']);
  await assert.rejects(ctx.service.createExport({ exportKind: 'subtitles_vtt', productionId: 'saved' }),
    { status: 400, message: /Cue 1/i });
  assert.deepEqual(await ctx.service.listExports(), []);
  assert.deepEqual(await fsp.readdir(ctx.service.exportsDir), []);

  for (const exportKind of kinds) {
    const cues = [first, { start: 2, end: 2.001, text: 'Fast' }];
    const result = await ctx.service.createExport({ exportKind, cues });
    assert.equal(result.verification.verified, true);
    assert.equal(result.verification.issues, 1);
    const row = await ctx.service.getExportRow(result.id);
    const text = await fsp.readFile(path.join(ctx.service.exportsDir, row.relative_path), 'utf8');
    const separator = exportKind === 'subtitles_srt' ? ',' : '.';
    assert.ok(text.includes(`00:00:02${separator}000 --> 00:00:02${separator}001`));
  }
});

test('oversized subtitles leave the prior revision intact', async t => {
  const ctx = await makeIsolatedStudio('cue-limit');
  t.after(() => ctx.cleanup());
  const cues = Array.from({ length: 5001 }, (_, i) => ({ id: String(i), start: i, end: i + 1, text: 'Hi' }));
  const saved = await ctx.service.saveSubtitles('limit', { cues: cues.slice(0, 5000) });
  assert.equal(saved.cues.length, 5000);
  const rawText = cues.map((_, i) => `${i + 1}\n${formatTimestamp(i, ',')} --> ${formatTimestamp(i + 1, ',')}\nHi\n`).join('\n');
  for (const input of [{ cues }, { rawText }]) {
    await assert.rejects(() => ctx.service.saveSubtitles('limit', input), error => error.status === 413 && /5,000/.test(error.message));
    const previous = await ctx.service.getSubtitles('limit');
    assert.equal(previous.revision, saved.revision);
    assert.deepEqual(previous.cues, saved.cues);
  }
});

test('asset paging accepts only safe integers and caps page size', async t => {
  const ctx = await makeIsolatedStudio('paging');
  t.after(() => ctx.cleanup());
  for (const [options, limit, offset] of [
    [{}, 60, 0], [{ limit: '2.5', offset: '3.2' }, 60, 0],
    [{ limit: -3, offset: -9 }, 60, 0], [{ limit: 900, offset: 0 }, 200, 0],
    [{ limit: '5', offset: '2' }, 5, 2], [{ limit: Infinity, offset: NaN }, 60, 0]
  ]) {
    const result = await ctx.service.listAssets(options);
    assert.deepEqual([result.limit, result.offset], [limit, offset]);
  }
});

test('nested intervals overlap the longest earlier cue without mutating input', () => {
  const cues = [[3, 4], [0, 10], [10, 11], [1, 2]].map(([start, end]) => ({ id: start, start, end, text: 'Hi' }));
  const original = structuredClone(cues);
  assert.deepEqual(validateCues(cues).filter(issue => issue.type === 'overlap').map(issue => issue.cueId), [1, 3]);
  assert.deepEqual(cues, original);
});

test('subtitle reading speed counts graphemes without spaces', () => {
  for (const text of ['😀'.repeat(12), 'é'.repeat(22), 'é'.repeat(22), 'a '.repeat(22), '👩‍💻'.repeat(22)]) {
    assert.equal(validateCues([{ start: 0, end: 1, text }]).length, 0);
  }
  assert.equal(validateCues([{ start: 0, end: 1, text: 'a'.repeat(23) }])[0].type, 'high_cps');
});

test('subtitle revisions reject stale saves and allow a retry after reload', async t => {
  const ctx = await makeIsolatedStudio('subtitle-revision');
  t.after(() => ctx.cleanup());
  const other = new CreatorStudioService(ctx.db, { dataDir: ctx.dir });
  const first = await ctx.service.saveSubtitles('shared', { baseRevision: 0, cues: [] });
  const second = await other.getSubtitles('shared');
  const cues = [{ id: 'a', start: 0, end: 1, text: 'First editor' }];
  const updated = await ctx.service.saveSubtitles('shared', { baseRevision: first.revision, cues });
  await assert.rejects(() => other.saveSubtitles('shared', { baseRevision: second.revision, cues: [] }), e => e.status === 409);
  const current = await other.getSubtitles('shared');
  assert.equal(current.revision, updated.revision);
  assert.deepEqual(current.cues, cues);
  const retried = await other.saveSubtitles('shared', { baseRevision: current.revision, cues: [] });
  assert.equal(retried.revision, current.revision + 1);
  const writes = await Promise.allSettled([ctx.service, other].map(service =>
    service.saveSubtitles('shared', { baseRevision: retried.revision, cues })));
  assert.equal(writes.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(writes.find(result => result.status === 'rejected').reason.status, 409);
});
