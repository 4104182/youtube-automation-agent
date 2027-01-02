const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => ({});
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  return origLoad.apply(this, arguments);
};

const { ThumbnailDesignerAgent } = require('../../agents/thumbnail-designer-agent');

test('formatThumbnailTitle and extractPrimaryText handle null, empty, and extra whitespace safely', () => {
  const agent = new ThumbnailDesignerAgent({}, {});

  assert.equal(agent.formatThumbnailTitle(null), '');
  assert.equal(agent.formatThumbnailTitle(undefined), '');
  assert.equal(agent.formatThumbnailTitle('   one   two   three   four   five   six  '), 'one two three four five...');

  assert.equal(agent.extractPrimaryText(null), 'WATCH');
  assert.equal(agent.extractPrimaryText('   '), 'WATCH');
  assert.equal(agent.extractPrimaryText('  secret   method  '), 'SECRET');
});
