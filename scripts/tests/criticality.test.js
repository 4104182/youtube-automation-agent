'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { activity, estimate, collect, pageLinks, rescore } = require('../growth/criticality');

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
  assert.throws(() => estimate('legacy.org_count: 9\n' + sample, counts), /Duplicate scoring key: legacy\.org_count/);
  assert.throws(() => estimate('default_score: 0.5\n' + sample, counts), /Duplicate scoring key: default_score/);
  assert.throws(() => estimate(sample.replace('legacy.org_count: 2', 'legacy.org_count: 2,3'), counts));
  assert.throws(() => estimate(sample, { ...counts, closed: 34 }), /Invalid activity/);
});

test('a next cursor without a last page is visible in the diagnostic', () => {
  const first = 'HTTP/2 200\r\nLink: <https://api.github.com/items?after=abc>; rel="next"';
  assert.deepEqual(pageLinks(first), { next: true, last: false });
  assert.deepEqual(pageLinks(first + ', <https://api.github.com/items?page=9>; rel="last"'), { next: true, last: true });
  assert.deepEqual(pageLinks('HTTP/2 200\n\nlink: <body>; rel="last"'), { next: false, last: false });
});

test('collect issues and discussion comments for the same time window, preserving real zeroes', () => {
  const seen = [];
  const since = '2026-10-01T00:00:00Z';
  const counts = collect('demo/oss', since, url => {
    seen.push(url);
    return url.includes('comments') ? '1\tcomment\n2\tcomment\n' : '1\tclosed\n2\topen\n3\tclosed\n';
  });
  assert.deepEqual(seen, [
    'repos/demo/oss/issues?state=all&since=' + since + '&per_page=100',
    'repos/demo/oss/issues/comments?since=' + since + '&per_page=100'
  ]);
  assert.deepEqual(counts, { updated: 3, closed: 2, comments: 2, frequency: 0.67 });
  assert.equal(collect('demo/oss', since, () => '').updated, 0);
  assert.throws(() => collect('demo/oss', since, () => { throw Error('API failed'); }), /API failed/);
});

test('the scorer can sort rows and only the three activity signals are replaced', () => {
  const raw = [
    'legacy.created_since: 16', 'legacy.updated_since: 0', 'legacy.contributor_count: 27',
    'legacy.org_count: 3', 'legacy.commit_frequency: 5.85', 'legacy.recent_release_count: 1',
    'legacy.updated_issues_count: 0', 'legacy.closed_issues_count: 0',
    'legacy.issue_comment_frequency: 0', 'legacy.github_mention_count: 0', 'default_score: 0.31762'
  ].join('\n');
  const counts = { updated: 211, closed: 205, frequency: 0.72 };
  const fixture = input => {
    const [header, original, corrected] = input.trim().split('\n');
    assert.equal(original, 'original,16,0,27,3,5.85,1,0,0,0,0');
    assert.equal(corrected, 'paginated,16,0,27,3,5.85,1,211,205,0.72,0');
    return [header + ',score', corrected + ',0.39598', original + ',0.31762'].join('\n');
  };
  assert.deepEqual(rescore(raw, counts, fixture), { original: '0.31762', paginated: '0.39598' });
  assert.throws(() => rescore(raw, counts, text => fixture(text).replace('0.39598', '0.40500')), /mismatch/);
  assert.throws(() => rescore(raw, counts, () => ''), /Invalid OpenSSF output/);
  assert.throws(() => rescore(raw, counts, text => fixture(text).replace('paginated', 'original')), /Missing OpenSSF/);
});
