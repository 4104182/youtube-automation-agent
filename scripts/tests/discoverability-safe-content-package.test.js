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

const { DiscoverabilityService } = require('../../utils/discoverability-service');

test('contentPackage ignores null entries in sections and provenance sources', () => {
  const service = new DiscoverabilityService({}, {});
  const pkg = service.contentPackage({
    id: 'prod-1',
    script: {
      title: 'Title',
      sections: [null, { title: 'Intro', content: 'Hello' }, 'bad-entry']
    },
    provenance: {
      sources: [
        null,
        { status: 'verified', url: 'https://example.com/a', title: 'Source A', publisher: 'Pub A' },
        { status: 'pending', url: 'https://example.com/b', title: 'Source B', publisher: 'Pub B' }
      ]
    }
  });

  assert.deepEqual(pkg.sections, [{ title: 'Intro', content: 'Hello' }]);
  assert.deepEqual(pkg.sources, [
    { url: 'https://example.com/a', title: 'Source A', publisher: 'Pub A' }
  ]);
});

test('contentPackage handles non-array provenance.sources safely', () => {
  const service = new DiscoverabilityService({}, {});
  const pkg = service.contentPackage({
    id: 'prod-2',
    script: { title: 'Title' },
    provenance: { sources: 'invalid' }
  });

  assert.deepEqual(pkg.sources, []);
});
