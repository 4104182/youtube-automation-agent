const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  if (request === '../utils/ai-text-service') return { AITextService: class { isAvailable() { return false; } } };
  return origLoad.apply(this, arguments);
};

const { ScriptWriterAgent } = require('../../agents/script-writer-agent');

test('prepareScriptRequest handles null strategy, malformed lessons, sources, and missing scenes safely', () => {
  const fromNull = ScriptWriterAgent.prepareScriptRequest(null);
  assert.equal(fromNull.topic, undefined);
  assert.deepEqual(fromNull.researchSources, []);
  assert.equal(fromNull.pendingCreativeApproval, false);

  const fromMalformed = ScriptWriterAgent.prepareScriptRequest({
    topic: 'Test topic',
    creativeContext: {
      creatorReviewedCandidate: {
        creatorReview: true,
        creativeInsights: [null, { approvalStatus: 'pending' }],
        evidence: [null, { sourceType: 'scholarly_research', url: 'https://example.com' }],
        scenes: null
      },
      storyDecision: {
        appliedLessons: 'not-an-array',
        visualBeat: 'beat-1'
      }
    }
  });

  assert.equal(fromMalformed.topic, 'Test topic');
  assert.equal(fromMalformed.pendingCreativeApproval, true);
  assert.equal(fromMalformed.researchSources.length, 1);
  assert.deepEqual(fromMalformed.storyPlan.visualBeats, ['beat-1']);
});
