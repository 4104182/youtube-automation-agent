'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ProvenanceService } = require('../../utils/provenance-service');

test('source dates distinguish omission, leap days and invalid input', () => {
  const service = new ProvenanceService();
  const url = 'https://example.com';
  const [empty] = service.normalizeSources([{ url }]);
  assert.equal(empty.publishedAt, null);
  assert.ok(Number.isFinite(Date.parse(empty.accessedAt)));
  const [dated] = service.normalizeSources([{ url, publishedAt: '2024-02-29', accessedAt: '2024-03-01T01:00:00+02:00' }]);
  assert.equal(dated.publishedAt, '2024-02-29T00:00:00.000Z');
  assert.equal(dated.accessedAt, '2024-02-29T23:00:00.000Z');
  for (const field of ['publishedAt', 'accessedAt']) {
    for (const value of ['2025-02-29', '2026-02-30T00:00:00Z', 'typo', 7]) {
      assert.throws(() => service.normalizeSources([{ url }, { url: url + '/two', [field]: value }]),
        error => error.status === 400 && error.message.includes('Source 2') && error.message.includes(field));
    }
  }
});

test('normalizeClaims rejects non-string claim text and preserves valid/legacy strings (#68)', () => {
  const { ProvenanceService } = require('../../utils/provenance-service');
  const service = new ProvenanceService({ load: () => ({}), save: () => {} });
  for (const bad of [{}, [], true, '   ']) {
    assert.throws(() => service.normalizeClaims([{ text: bad }]), /Claim 1 requires text/);
  }
  const res = service.normalizeClaims([{ text: '  Normal text  ' }, { claim: '  Legacy claim  ' }]);
  assert.equal(res[0].text, 'Normal text');
  assert.equal(res[1].text, 'Legacy claim');
});
