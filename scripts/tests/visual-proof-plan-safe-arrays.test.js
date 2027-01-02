const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './scene-repair-service') {
    return { composeFlowPrompt: () => 'prompt' };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { proofPlan } = require('../../utils/visual-proof-plan');

const master = { id: 'm1', spec: { design: 'd', wardrobe: 'w' } };

// Missing/undefined evidence and null approvedLessons must not throw
const plan = proofPlan({ title: 'Test Topic' }, master, null);
assert.deepEqual(plan.sourceUrls, []);
assert.equal(plan.scenes.length, 7);
assert.deepEqual(plan.scenes[0].flowMetadata.approvedLessonIds, []);

// Null entries in evidence and approvedLessons must be skipped safely
const filtered = proofPlan(
  {
    title: 'Test Topic',
    evidence: [
      null,
      { sourceType: 'scholarly_research', url: 'https://example.org/study' },
      { sourceType: 'scholarly_research', url: '' },
      { sourceType: 'other', url: 'https://example.org/other' }
    ]
  },
  master,
  [null, { id: 'lesson1' }, {}]
);
assert.deepEqual(filtered.sourceUrls, ['https://example.org/study']);
assert.deepEqual(filtered.scenes[0].flowMetadata.approvedLessonIds, ['lesson1']);

console.log('visual-proof-plan-safe-arrays: PASS');
