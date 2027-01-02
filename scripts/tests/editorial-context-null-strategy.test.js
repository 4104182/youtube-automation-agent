'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { editorialPillars, editorialNarrativeMode, learningCohort } = require('../../utils/channel-editorial-context');

test('editorialPillars handles null strategy without throwing TypeError', () => {
  assert.deepEqual(editorialPillars(null), []);
});

test('editorialNarrativeMode handles null strategy without throwing TypeError', () => {
  assert.equal(editorialNarrativeMode(null), 'fictional_everyday');
});

test('learningCohort handles null attributes without throwing TypeError', () => {
  assert.equal(learningCohort(null), 'legacy:unclassified:unknown:long_form');
});
