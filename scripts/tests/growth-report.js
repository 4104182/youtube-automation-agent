const assert = require('node:assert/strict');
const { repositoryName, formatPercent, markdownBaseline, markdownForks, percent } = require('../growth/snapshot-github');

function buildSnapshot(overrides = {}) {
  return {
    schemaVersion: 1,
    snapshotDate: '2026-08-18',
    capturedAt: '2026-08-18T19:51:41.427Z',
    repository: {
      fullName: 'example/repo',
      stars: 10,
      forks: 2,
      forkToStarPercent: 20,
      subscribers: 3,
      topics: 4,
      pushedAt: '2026-08-18T17:03:25Z',
      ...(overrides.repository || {})
    },
    traffic: {
      views: { count: 12, uniques: 7, days: [] },
      clones: { count: 4, uniques: 2, days: [] },
      referrers: [{ referrer: 'github.com', count: 8, uniques: 5 }],
      referrersUnavailable: null,
      uniqueCloneVisitorIndicatorPercent: 28.6,
      ...(overrides.traffic || {})
    },
    stars: overrides.stars !== undefined
      ? overrides.stars
      : { totalTimestamped: 2, daily: [{ date: '2026-08-18', stars: 2 }] }
  };
}

module.exports = function growthReport() {
  const slug = repositoryName();
  assert.equal(require('../../package.json').repository.url, 'git+https://github.com/' + slug + '.git');
  assert.equal(repositoryName('other/my-fork'), 'other/my-fork');
  assert.throws(() => repositoryName('other/my-fork/issues'));
  assert.equal(formatPercent(percent(1, 0)), 'N/A');
  assert.equal(formatPercent(percent(0, 5)), '0%');
  assert.equal(formatPercent(percent(1, 4)), '25%');

  assert.equal(typeof markdownBaseline, 'function');

  // Free text must stay in one Markdown cell without changing the JSON reports.
  const label = 'notes/a|b\\c\r\nnext\rlast\nline';
  const escaped = 'notes/a\\|b\\\\c next last line';
  const sample = buildSnapshot({ traffic: { referrers: [{ referrer: label, count: 8, uniques: 5 }] } });
  const census = {
    snapshotDate: sample.snapshotDate, repository: 'example/repo', repositoryForkCount: 1,
    totalForks: 1, comparedCandidates: 1, aheadForks: 1, starredForks: 0,
    manualReview: [{
      fullName: 'owner/fork', htmlUrl: 'https://github.com/owner/fork', aheadBy: 2,
      stars: 0, pushedAt: '2026-08-18', changedFiles: [label, 'README.md']
    }]
  };
  const original = JSON.stringify([sample, census]);
  assert.ok(markdownBaseline(sample).split('\n').includes('| ' + escaped + ' | 8 | 5 |'));
  assert.ok(markdownForks(census).split('\n').includes(
    '| [owner/fork](https://github.com/owner/fork) | 2 | 0 | 2026-08-18 | ' + escaped + ', README.md |'
  ));
  assert.equal(JSON.stringify([sample, census]), original);

  // Partial direction 1: views available, clones unavailable
  const viewsOnly = markdownBaseline(buildSnapshot({
    traffic: {
      views: { count: 12, uniques: 7, days: [] },
      clones: { unavailable: true, reason: 'HTTP 403 secret-clones-response' },
      referrers: [{ referrer: 'github.com', count: 8, uniques: 5 }],
      referrersUnavailable: null,
      uniqueCloneVisitorIndicatorPercent: null
    }
  }));
  assert.match(viewsOnly, /- Views: 12 \(7 unique\)/);
  assert.match(viewsOnly, /- Clones: Unavailable/);
  assert.doesNotMatch(viewsOnly, /- Clones: 0/);
  assert.doesNotMatch(viewsOnly, /Unique-cloner \/ unique-visitor indicator/);
  assert.doesNotMatch(viewsOnly, /secret-clones-response/);
  assert.match(viewsOnly, /\| github\.com \| 8 \| 5 \|/);

  // Partial direction 2: views unavailable, clones available
  const clonesOnly = markdownBaseline(buildSnapshot({
    traffic: {
      views: { unavailable: true, reason: 'HTTP 403 secret-views-response' },
      clones: { count: 5, uniques: 3, days: [] },
      referrers: [],
      referrersUnavailable: 'HTTP 403 secret-referrers-response',
      uniqueCloneVisitorIndicatorPercent: null
    }
  }));
  assert.match(clonesOnly, /- Views: Unavailable/);
  assert.doesNotMatch(clonesOnly, /- Views: 0/);
  assert.match(clonesOnly, /- Clones: 5 \(3 unique\)/);
  assert.doesNotMatch(clonesOnly, /Unique-cloner \/ unique-visitor indicator/);
  assert.doesNotMatch(clonesOnly, /secret-views-response/);
  assert.doesNotMatch(clonesOnly, /secret-referrers-response/);
  assert.match(clonesOnly, /## Top referrers\n\nTop referrers unavailable\./);
  assert.doesNotMatch(clonesOnly, /\| Referrer \| Views \| Unique visitors \|/);

  // All-zero counts: preserve genuine zeros, omit ratio when denominator is 0, distinguish empty referrers
  const allZero = markdownBaseline(buildSnapshot({
    repository: {
      stars: 0,
      forks: 0,
      forkToStarPercent: null,
      subscribers: 0,
      topics: 0
    },
    traffic: {
      views: { count: 0, uniques: 0, days: [] },
      clones: { count: 0, uniques: 0, days: [] },
      referrers: [],
      referrersUnavailable: null,
      uniqueCloneVisitorIndicatorPercent: null
    },
    stars: { totalTimestamped: 0, daily: [{ date: '2026-08-18', stars: 0 }] }
  }));
  assert.match(allZero, /- Stars: 0/);
  assert.match(allZero, /- Forks: 0/);
  assert.match(allZero, /- Fork-to-star ratio: N\/A/);
  assert.match(allZero, /- Views: 0 \(0 unique\)/);
  assert.match(allZero, /- Clones: 0 \(0 unique\)/);
  assert.doesNotMatch(allZero, /Unique-cloner \/ unique-visitor indicator/);
  assert.match(allZero, /## Top referrers\n\nNo referrers recorded\./);
  assert.doesNotMatch(allZero, /Top referrers unavailable/);
  assert.match(allZero, /\| 2026-08-18 \| 0 \|/);

  // Genuine 0% ratio when views > 0 and clones === 0
  const zeroClonesWithViews = markdownBaseline(buildSnapshot({
    traffic: {
      views: { count: 10, uniques: 5, days: [] },
      clones: { count: 0, uniques: 0, days: [] },
      referrers: [],
      referrersUnavailable: null,
      uniqueCloneVisitorIndicatorPercent: 0
    }
  }));
  assert.match(zeroClonesWithViews, /- Views: 10 \(5 unique\)/);
  assert.match(zeroClonesWithViews, /- Clones: 0 \(0 unique\)/);
  assert.match(zeroClonesWithViews, /- Unique-cloner \/ unique-visitor indicator: 0%/);

  // Unavailable star history vs successful empty star history
  const missingStars = markdownBaseline(buildSnapshot({
    stars: { unavailable: true, reason: 'HTTP 500 private-stars-error', daily: [] }
  }));
  assert.match(missingStars, /## Stars added by UTC day\n\nStar history unavailable\./);
  assert.doesNotMatch(missingStars, /\| Date \| Stars \|/);
  assert.doesNotMatch(missingStars, /private-stars-error/);

  const emptyStars = markdownBaseline(buildSnapshot({
    stars: { totalTimestamped: 0, daily: [] }
  }));
  assert.match(emptyStars, /## Stars added by UTC day\n\nNo star history recorded\./);
  assert.doesNotMatch(emptyStars, /Star history unavailable/);
  assert.doesNotMatch(emptyStars, /\| Date \| Stars \|/);

  // Complete healthy snapshot renders both counts, ratio, referrers table, and star history table
  const healthy = markdownBaseline(buildSnapshot());
  assert.match(healthy, /- Views: 12 \(7 unique\)/);
  assert.match(healthy, /- Clones: 4 \(2 unique\)/);
  assert.match(healthy, /- Unique-cloner \/ unique-visitor indicator: 28\.6%/);
  assert.match(healthy, /\| github\.com \| 8 \| 5 \|/);
  assert.match(healthy, /\| 2026-08-18 \| 2 \|/);

  // Both traffic sources unavailable and object-shaped unavailable referrers/missing stars
  const allUnavailable = markdownBaseline(buildSnapshot({
    traffic: {
      views: { unavailable: true, reason: 'raw-views-token' },
      clones: { unavailable: true, reason: 'raw-clones-token' },
      referrers: { unavailable: true, reason: 'raw-referrers-token' },
      referrersUnavailable: null,
      uniqueCloneVisitorIndicatorPercent: 50
    },
    stars: null
  }));
  assert.match(allUnavailable, /- Views: Unavailable/);
  assert.match(allUnavailable, /- Clones: Unavailable/);
  assert.doesNotMatch(allUnavailable, /Unique-cloner \/ unique-visitor indicator/);
  assert.match(allUnavailable, /## Top referrers\n\nTop referrers unavailable\./);
  assert.match(allUnavailable, /## Stars added by UTC day\n\nStar history unavailable\./);
  assert.doesNotMatch(allUnavailable, /raw-views-token|raw-clones-token|raw-referrers-token/);
};

