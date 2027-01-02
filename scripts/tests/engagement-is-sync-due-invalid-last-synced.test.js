'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { AudienceEngagementService } = require('../../utils/audience-engagement-service');

test('isSyncDue returns true when lastSyncedAt is an invalid timestamp', () => {
  const service = new AudienceEngagementService({}, {}, {});
  const now = new Date('2027-01-02T12:00:00Z');
  const publishedAt = '2027-01-02T00:00:00Z';

  assert.equal(service.isSyncDue({ lastSyncedAt: 'invalid-date' }, publishedAt, now), true);
});

test('isSyncDue still respects valid recent lastSyncedAt', () => {
  const service = new AudienceEngagementService({}, {}, {});
  const now = new Date('2027-01-02T12:00:00Z');
  const publishedAt = '2027-01-02T00:00:00Z';

  assert.equal(service.isSyncDue({ lastSyncedAt: '2027-01-02T11:00:00Z' }, publishedAt, now), false);
});
