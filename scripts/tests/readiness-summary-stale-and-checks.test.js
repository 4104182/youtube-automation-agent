'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './ai-text-service') return { AITextService: class {} };
  if (request === './ai-video-generator') return { AIVideoGenerator: class {} };
  if (request === './ffmpeg') return { checkFFmpeg: async () => ({}), runFFmpeg: async () => {} };
  if (request === './youtube-metadata-validator') return { validateYouTubeMetadata: () => ({}) };
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  if (request === './media-generation-service') return { MediaGenerationService: class {} };
  return origLoad.apply(this, arguments);
};

const { ProductionReadinessService } = require('../../utils/production-readiness-service');

test('getSummary marks run stale when timestamp is invalid and handles malformed checks', async () => {
  const db = {
    async getLatestReadinessRun() {
      return {
        status: 'failed',
        completed_at: 'not-a-date',
        checks: [null, { id: 'video_assembly', blocking: true, status: 'failed' }]
      };
    }
  };
  const service = new ProductionReadinessService(db, {}, { now: () => new Date('2027-01-02T00:00:00Z') });
  const summary = await service.getSummary();

  assert.equal(summary.stale, true);
  assert.deepEqual(summary.blockingFailures, ['video_assembly']);
});

test('getSummary handles missing non-array checks safely', async () => {
  const db = {
    async getLatestReadinessRun() {
      return {
        status: 'passed',
        completed_at: '2027-01-01T23:00:00Z',
        checks: null
      };
    }
  };
  const service = new ProductionReadinessService(db, {}, { now: () => new Date('2027-01-02T00:00:00Z') });
  const summary = await service.getSummary();

  assert.equal(summary.stale, false);
  assert.deepEqual(summary.blockingFailures, []);
});
