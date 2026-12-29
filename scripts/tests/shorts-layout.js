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
};
