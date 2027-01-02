const test = require('node:test');
const assert = require('node:assert/strict');
const { ProvenanceService } = require('../../utils/provenance-service');

test('ProvenanceService handles null input in initialize, review, and build', async () => {
  let saved = null;
  const db = {
    async getContentProvenance() { return saved; },
    async saveContentProvenance(_id, data) { saved = data; }
  };
  const service = new ProvenanceService(db);

  const built = service.build(null);
  assert.equal(built.status, 'not_required');
  assert.deepEqual(built.sources, []);
  assert.deepEqual(built.claims, []);

  const initialized = await service.initialize('prod-1', null);
  assert.equal(initialized.status, 'not_required');

  const reviewed = await service.review('prod-1', null);
  assert.equal(reviewed.status, 'not_required');
});
