const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CompetitorResearch } = require('../../utils/competitor-research');

test('generation returns null on malformed or non-object JSON setting', async () => {
  for (const raw of ['{broken', 'null', '42', '[]']) {
    const research = new CompetitorResearch({
      async getSetting() { return raw; }
    });
    assert.equal(await research.generation(), null);
  }
});

test('generation returns parsed object for valid setting', async () => {
  const expected = { id: 'gen-1', createdAt: '2026-01-01T00:00:00.000Z' };
  const research = new CompetitorResearch({
    async getSetting() { return JSON.stringify(expected); }
  });
  assert.deepEqual(await research.generation(), expected);
});
