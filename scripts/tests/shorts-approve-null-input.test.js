'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './ffmpeg') return { runFFmpeg: async () => {} };
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  if (request === './youtube-metadata-validator') return { normalizeTags: () => [] };
  return origLoad.apply(this, arguments);
};

const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

test('approve rejects null input with 409 SHORT_APPROVAL_REQUIRED instead of TypeError', async () => {
  const service = new ShortsRepurposingService({}, {});

  await assert.rejects(
    () => service.approve('prod-1', 'clip-1', null),
    (err) => {
      assert.equal(err.status, 409);
      assert.equal(err.code, 'SHORT_APPROVAL_REQUIRED');
      return true;
    }
  );
});
