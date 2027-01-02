'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { prepareVisualProof } = require('../prepare-visual-proof');

const ROOT = path.resolve(__dirname, '../..');

test('prepareVisualProof disables redirects on all outbound fetch calls', async () => {
  const prevFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith('/api/visual-production')) {
      return { ok: true, json: async () => ({ result: { masters: [{ id: 'm1', status: 'proposed', spec: { name: 'Aru · birch connection proposal' } }] } }) };
    }
    if (url.endsWith('/api/intelligence')) {
      return { ok: true, json: async () => ({ result: { recommendations: [{ id: 'c1', key: 'birch_problem' }] } }) };
    }
    if (url.endsWith('/api/visual-production/proofs')) {
      return { ok: true, json: async () => ({ result: { id: 'p1', status: 'draft', scenes: [{ duration: 5 }] } }) };
    }
    throw new Error('Unexpected URL: ' + url);
  };
  try {
    const out = await prepareVisualProof('http://127.0.0.1:3457');
    assert.equal(out.proofId, 'p1');
    assert.equal(calls.length, 3);
    for (const c of calls) {
      assert.equal(c.init?.redirect, 'error', `Missing redirect: 'error' for ${c.url}`);
    }
  } finally {
    global.fetch = prevFetch;
  }
});

test('flowpilot background AI_PLAN disables redirects and omits credentials', () => {
  const source = fs.readFileSync(path.join(ROOT, 'integrations/flowpilot-local/extension/background.js'), 'utf8');
  const match = source.match(/case "AI_PLAN":\{[\s\S]*?break;|case "AI_PLAN":\{[\s\S]*?return result;\s*\}/);
  assert.ok(match, 'Expected AI_PLAN handler in background.js');
  const body = match[0];
  assert.match(body, /redirect:\s*"error"/, 'AI_PLAN fetch must set redirect: "error"');
  assert.match(body, /credentials:\s*"omit"/, 'AI_PLAN fetch must set credentials: "omit"');
  assert.match(body, /referrerPolicy:\s*"no-referrer"/, 'AI_PLAN fetch must set referrerPolicy: "no-referrer"');
  assert.match(body, /cache:\s*"no-store"/, 'AI_PLAN fetch must set cache: "no-store"');
});
