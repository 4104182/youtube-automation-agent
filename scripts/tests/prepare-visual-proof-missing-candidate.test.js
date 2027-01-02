'use strict';
const assert = require('node:assert/strict');
const { prepareVisualProof } = require('../prepare-visual-proof');

(async () => {
  const calls = [];
  const origFetch = global.fetch;
  global.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body });
    if (url.endsWith('/api/visual-production')) {
      return {
        ok: true,
        json: async () => ({
          result: { masters: [{ id: 'm1', status: 'draft', spec: { name: 'Aru · birch connection proposal' } }] }
        })
      };
    }
    if (url.endsWith('/api/intelligence')) {
      return {
        ok: true,
        json: async () => ({ result: { recommendations: [] } })
      };
    }
    if (url.endsWith('/api/visual-production/proofs')) {
      return {
        ok: true,
        json: async () => ({ result: { id: 'p1', status: 'draft', scenes: [] } })
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    await assert.rejects(
      () => prepareVisualProof('http://127.0.0.1:3457'),
      /birch_problem/i
    );
    assert.equal(
      calls.some(c => c.url.endsWith('/api/visual-production/proofs')),
      false,
      'must not POST /api/visual-production/proofs when candidate is missing'
    );
    console.log('PASS: prepareVisualProof fails fast when birch_problem candidate is missing');
  } finally {
    global.fetch = origFetch;
  }
})();
