'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'googleapis') return { google: { youtube: () => ({}) } };
    if (request === '../utils/logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === '../utils/youtube-metadata-validator') return { assertValidYouTubeMetadata: () => {} };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/publishing-scheduling-agent');
    delete require.cache[resolved];
    return require('../../agents/publishing-scheduling-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('calculatePublishingFrequency handles zero-span and invalid timestamps without Infinity or NaN', () => {
  const { PublishingSchedulingAgent } = loadAgent();
  const sameTime = PublishingSchedulingAgent.prototype.calculatePublishingFrequency([
    { publishedAt: '2027-01-01T12:00:00Z' },
    { publishedAt: '2027-01-01T12:00:00Z' },
  ]);
  assert.equal(sameTime, 'Insufficient data');

  const invalid = PublishingSchedulingAgent.prototype.calculatePublishingFrequency([
    { publishedAt: 'not-a-date' },
    { publishedAt: '2027-01-05T12:00:00Z' },
  ]);
  assert.equal(invalid, 'Insufficient data');
});

test('calculatePublishingFrequency computes normal frequency accurately', () => {
  const { PublishingSchedulingAgent } = loadAgent();
  const result = PublishingSchedulingAgent.prototype.calculatePublishingFrequency([
    { publishedAt: '2027-01-01T00:00:00Z' },
    { publishedAt: '2027-01-03T00:00:00Z' },
  ]);
  assert.equal(result, '1.0 videos per day');
});
