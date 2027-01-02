'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { channelIdentity } = require('../../utils/competitor-research');

test('channelIdentity rejects non-YouTube vanityChannelUrl origins and invalid URLs', () => {
  const approved = { handle: 'ExampleCreator', url: 'https://www.youtube.com/@ExampleCreator' };
  const channelId = 'UC' + 'a'.repeat(22);

  const spoofedHtml = `var ytInitialData = ${JSON.stringify({
    metadata: {
      channelMetadataRenderer: {
        externalId: channelId,
        title: 'Spoof',
        vanityChannelUrl: 'https://evil.example/@ExampleCreator'
      }
    }
  })};`;
  assert.throws(
    () => channelIdentity(spoofedHtml, approved),
    /Exact handle identity could not be verified/
  );

  const invalidHtml = `var ytInitialData = ${JSON.stringify({
    metadata: {
      channelMetadataRenderer: {
        externalId: channelId,
        title: 'BadUrl',
        vanityChannelUrl: 'not-a-valid-url'
      }
    }
  })};`;
  assert.throws(
    () => channelIdentity(invalidHtml, approved),
    /Exact handle identity could not be verified/
  );

  const validHtml = `var ytInitialData = ${JSON.stringify({
    metadata: {
      channelMetadataRenderer: {
        externalId: channelId,
        title: 'Real Creator',
        vanityChannelUrl: 'https://www.youtube.com/@ExampleCreator'
      }
    }
  })};`;
  const identity = channelIdentity(validHtml, approved);
  assert.equal(identity.verifiedChannelId, channelId);
});
