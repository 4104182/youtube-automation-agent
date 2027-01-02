const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

async function run() {
  let saved = null;
  const db = {
    updateShortClip: async (_id, changes) => {
      saved = changes;
      return changes;
    }
  };
  const service = new ShortsRepurposingService(db, {});
  service.requireClip = async () => ({ id: 'clip1', status: 'proposed', layout: 'blur' });

  // null tags must clear tags, not store ['null']
  await service.update('prod1', 'clip1', { tags: null });
  assert.deepEqual(saved.tags, [], 'tags: null must become empty array, not ["null"]');

  // array with null/undefined/objects must drop invalid entries
  await service.update('prod1', 'clip1', { tags: ['history', null, undefined, {}, '  shorts  ', 'history'] });
  assert.deepEqual(saved.tags, ['history', 'shorts']);

  // comma-separated string continues to work
  await service.update('prod1', 'clip1', { tags: 'alpha, beta , alpha, ' });
  assert.deepEqual(saved.tags, ['alpha', 'beta']);

  console.log('shorts-repurposing-safe-tags: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
