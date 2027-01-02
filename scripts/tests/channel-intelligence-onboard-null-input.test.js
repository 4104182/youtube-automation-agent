const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './channel-learning-engine') return { ChannelLearningEngine: class {} };
  if (request === '../agents/content-strategy-agent') return { ContentStrategyAgent: class {} };
  if (request === './credential-manager') return { CredentialManager: class {} };
  if (request === './youtube-metadata-validator') return { parseYouTubeFeed() { return []; } };
  if (request === '../agents/script-writer-agent') return { ScriptWriterAgent: class {} };
  if (request === './competitor-research') return { CompetitorResearch: class {}, APPROVED_COMPETITORS: [] };
  if (request === './original-storyboard') return { buildOriginalStoryboard() { return null; } };
  return origLoad.apply(this, arguments);
};

const { ChannelIntelligenceService } = require('../../utils/channel-intelligence-service');

test('onboardChannel returns 400 validation errors instead of TypeError on null input or null video items', async () => {
  const service = new ChannelIntelligenceService({}, { credentials: {} });

  await assert.rejects(
    () => service.onboardChannel(null),
    err => err.status === 400 && /valid creator channel ID/i.test(err.message)
  );

  await assert.rejects(
    () => service.onboardChannel({ channelId: 'UC' + 'a'.repeat(22), videos: [null] }),
    err => err.status === 400 && /historical video references/i.test(err.message)
  );
});
