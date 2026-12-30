'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { activity, estimate } = require('../growth/criticality');

test('Activity counts distinct rows across pages without relying on a last page', () => {
  const rows = Array.from({ length: 101 }, (_, i) => i + '\topen').join('\n');
  assert.deepEqual(activity(rows + '\n100\tclosed\n', '1\tcomment\n1\tcomment\n2\tcomment\n'),
    { updated: 101, closed: 1, comments: 2, frequency: 0.02 });
  assert.equal(activity('', '').frequency, 0);
  assert.throws(() => activity('error', ''));
});

test('Reproduce the pinned upstream baseline before replacing only activity inputs', () => {
  const sample = `legacy.created_since: 16
legacy.updated_since: 0
legacy.contributor_count: 7
legacy.org_count: 2
legacy.commit_frequency: 2.92
legacy.recent_release_count: 1
legacy.updated_issues_count: 0
legacy.closed_issues_count: 0
legacy.issue_comment_frequency: 0
legacy.github_mention_count: 0
default_score: 0.27049`;
  const counts = { updated: 33, closed: 18, frequency: 0.48 };
  assert.equal(estimate(sample, counts), '0.32013');
  assert.throws(() => estimate(sample.replace('0.27049', '0.5'), counts));
  assert.throws(() => estimate(sample.replace('org_count', 'missing'), counts));
  // Reject duplicate scoring keys
assert.throws(
  () => estimate('legacy.org_count: 9\n' + sample, counts),
  /Duplicate scoring key: legacy\.org_count/
);

// Reject duplicate default_score
assert.throws(
  () => estimate('default_score: 0.5\n' + sample, counts),
  /Duplicate scoring key: default_score/
);

// Ensure valid reports remain unaffected
assert.equal(estimate(sample, counts), '0.32013');
});
