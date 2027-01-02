const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './scene-repair-service') {
    return {
      buildFlowMetadata(meta) {
        return { sourceUrls: meta.sourceUrls };
      }
    };
  }
  return origLoad.apply(this, arguments);
};

const { buildOriginalStoryboard } = require('../../utils/original-storyboard');

test('buildOriginalStoryboard handles null candidate, malformed lessons, and missing evidence safely', () => {
  assert.equal(buildOriginalStoryboard(null, []), null);
  assert.equal(buildOriginalStoryboard({ key: 'other' }, []), null);

  const result = buildOriginalStoryboard(
    {
      key: 'birch_problem',
      generationId: 'gen-1',
      audienceProblem: 'How to glue a stone point?',
      evidence: null
    },
    [
      null,
      { id: 'lesson-1', title: 'Gap', rationale: 'Show gap', status: 'approved', evidence: null },
      {
        id: 'lesson-2',
        title: 'Proof',
        rationale: 'Keep evidence clear',
        status: 'pending',
        evidence: { sourceUrl: 'https://example.com', competitorChannelId: 'ch-1', hypothesis: 'h1', generationId: 'gen-1' }
      }
    ]
  );

  assert.equal(result.status, 'provisional_for_creator_review');
  assert.equal(result.trace.length, 2);
  assert.equal(result.trace[0].sourceUrl, null);
  assert.equal(result.trace[1].sourceUrl, 'https://example.com');
  assert.deepEqual(result.beats[0].sourceUrls, []);
});
