const assert = require('node:assert/strict');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

module.exports = async function testShortsLayout() {
  const clip = {
    productionId: 'prod', status: 'rendered', layout: 'blur',
    outputPath: 'short.mp4', captionsPath: 'short.srt'
  };
  const db = { updateShortClip: async (id, changes) => ({ ...clip, ...changes }) };
  const service = new ShortsRepurposingService(db, null, { logger: {} });
  service.requireClip = async () => clip;
  const save = input => service.update('prod', 'clip', input);

  const renamed = { ...clip, title: 'New title' };
  assert.deepEqual(await save({ title: renamed.title }), renamed);
  assert.deepEqual(await save({ title: renamed.title, layout: 'blur' }), renamed);
  assert.deepEqual(await save({ layout: 'crop' }), {
    ...clip, layout: 'crop', status: 'proposed', outputPath: null, captionsPath: null
  });
  await assert.rejects(save({ layout: 'invalid' }), /Short layout/);
  clip.status = 'approved';
  await assert.rejects(save({ layout: 'blur' }), { status: 409 });

  const fs = require('node:fs/promises');
  const os = require('node:os');
  const path = require('node:path');
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'shorts-silent-'));
  try {
    const sourcePath = path.join(temp, 'source.mp4');
    await fs.writeFile(sourcePath, 'source');
    const calls = [];
    const updates = [];
    const silentClip = {
      id: 'clip-silent', productionId: 'prod-silent', status: 'proposed', layout: 'blur',
      startSeconds: 0, duration: 5, sourceSceneIds: ['s1'], outputPath: null, captionsPath: null
    };
    const renderDb = {
      getShortClip: async () => silentClip,
      getProductionBundle: async () => ({
        review_status: 'approved',
        assets: { finalVideo: { path: sourcePath, simulated: false } },
        scenes: [{ id: 's1', status: 'ready', narrationStatus: 'intentional_silence', scriptText: '', label: 'Backstage notes' }]
      }),
      updateShortClip: async (id, changes) => {
        updates.push(changes);
        return { ...silentClip, ...changes };
      }
    };
    const renderService = new ShortsRepurposingService(renderDb, null, {
      logger: {},
      dataRoot: path.join(temp, 'shorts'),
      runFFmpeg: async args => {
        calls.push(args);
        const last = args[args.length - 1];
        if (last.endsWith('.mp4')) await fs.writeFile(last, 'mp4');
      }
    });
    const rendered = await renderService.render('prod-silent', 'clip-silent');
    assert.equal(rendered.status, 'rendered');
    assert.equal(rendered.captionsPath, null);
    const filter = calls[0][calls[0].indexOf('-filter_complex') + 1];
    assert.ok(filter.includes('[shortv]'));
    assert.ok(!filter.includes('subtitles='));
    await assert.rejects(fs.stat(path.join(temp, 'shorts', 'prod-silent', 'clip-silent.srt')));
    assert.ok(updates.some(update => update.status === 'rendered' && update.captionsPath === null));
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
};
