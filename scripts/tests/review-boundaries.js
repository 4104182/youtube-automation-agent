const assert = require('node:assert/strict');
const { ProvenanceService } = require('../../utils/provenance-service');
const { PublishingSchedulingAgent } = require('../../agents/publishing-scheduling-agent');

module.exports = async function reviewBoundaries() {
  let saved;
  const service = new ProvenanceService({
    getContentProvenance: async () => saved,
    saveContentProvenance: async (_, value) => { saved = value; }
  });
  const source = { id: 'paper', url: 'https://example.org/paper', status: 'verified' };
  const claim = { id: 'fact', text: 'A claim', status: 'supported', sourceUrls: [source.url] };
  const draft = await service.initialize('fixture', {
    strategy: { researchSources: [source] },
    script: { claims: [claim, { id: 'waiver', text: 'Another claim', status: 'waived', notes: 'Generated note' }] }
  });
  assert.equal(draft.status, 'blocked');
  assert.equal(draft.sources[0].status, 'pending');
  assert.deepEqual(draft.claims.map(item => item.status), ['pending', 'pending']);
  assert.deepEqual(draft.claims[0].sourceIds, ['paper']);
  assert.throws(() => service.build({ sources: [source, { ...source, url: 'https://example.org/other' }] }), /Duplicate source ID/);
  assert.throws(() => service.build({ claims: [claim, claim] }), /Duplicate claim ID/);
  assert.throws(() => service.build({ claims: Array(101).fill(claim) }), /100 claims/);
  assert.throws(() => service.build({ sources: Array(51).fill(source) }), /50 sources/);
  const reviewed = await service.review('fixture', { sources: [source], claims: [claim] });
  assert.equal(reviewed.status, 'verified');
  assert.equal(await service.initialize('fixture'), reviewed);

  const agent = new PublishingSchedulingAgent({ updateScheduleEntry: async () => {} }, {});
  agent.logger = { info() {}, warn() {} };
  agent.getVideoStream = async () => ({});
  const publishTime = new Date(Date.now() + 3600000).toISOString();
  for (const privacyStatus of ['private', 'unlisted', 'public']) {
    let status;
    agent.youtube = { videos: { insert: async request => {
      status = request.requestBody.status;
      return { data: { id: 'fixture1234' } };
    } } };
    await agent.uploadToYouTube({ publishTime, metadata: {
      privacyStatus, seo: { title: 'Test' }, video: { path: 'fixture.mp4' }
    } });
    assert.equal(status.privacyStatus, privacyStatus === 'public' ? 'private' : privacyStatus);
    assert.equal(status.publishAt, privacyStatus === 'public' ? publishTime : undefined);
  }
};
