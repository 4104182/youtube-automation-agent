'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadService() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/audience-engagement-service');
    delete require.cache[resolved];
    return require('../../utils/audience-engagement-service');
  } finally {
    Module._load = origLoad;
  }
}

test('parseAIJsonResponse extracts balanced JSON when prose contains brackets', () => {
  const { AudienceEngagementService } = loadService();
  const parse = raw => AudienceEngagementService.prototype.parseAIJsonResponse(raw);
  assert.deepEqual(
    parse('See [note 1]: {"comments":[{"id":"a"}],"themes":[]} (end)'),
    { comments: [{ id: 'a' }], themes: [] }
  );
  assert.deepEqual(
    parse('Here are the items [draft]: [{"id":"a","text":"ok [done]"}]'),
    [{ id: 'a', text: 'ok [done]' }]
  );
  assert.equal(parse('no json here [just text]'), null);
});
