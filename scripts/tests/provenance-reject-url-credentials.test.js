'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ProvenanceService } = require('../../utils/provenance-service');

test('ProvenanceService.validUrl rejects URLs with embedded credentials', () => {
  const service = new ProvenanceService({});
  assert.equal(service.validUrl('https://user:secret@example.com/article'), '');
  assert.equal(service.validUrl('https://token@example.com/article'), '');
  assert.equal(service.validUrl('https://example.com/article'), 'https://example.com/article');
});

test('ProvenanceService.normalizeSources rejects source URLs containing credentials', () => {
  const service = new ProvenanceService({});
  assert.throws(
    () => service.normalizeSources([{ url: 'https://user:pass@example.com/source' }]),
    { message: 'Source 1 requires a valid http or https URL' }
  );
});
